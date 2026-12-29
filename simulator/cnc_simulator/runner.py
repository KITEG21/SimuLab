"""MQTT runner: bridges paho-mqtt commands to pure MachineSimulator instances."""

from __future__ import annotations

import json
import logging
import queue
import threading
import time
from dataclasses import dataclass
from typing import Any

import paho.mqtt.client as mqtt

from .config import Settings
from .contract import EventEnvelope
from .machine import MachineSimulator, SimulationConfig

logger = logging.getLogger(__name__)


@dataclass
class _Command:
    machine_code: str
    payload: dict[str, Any]


class SimulatorRunner:
    """Owns one simulator per machine and ticks them from a single thread.

    MQTT callbacks only enqueue commands; all simulation state is mutated in
    :meth:`step`, which keeps the logic race-free without fine-grained locks.
    """

    def __init__(self, settings: Settings, client: mqtt.Client | None = None) -> None:
        self._settings = settings
        self._commands: queue.SimpleQueue[_Command] = queue.SimpleQueue()
        self._machines: dict[str, MachineSimulator] = {}
        self._stopping = threading.Event()
        self._client = client or self._build_client()

    @property
    def client(self) -> mqtt.Client:
        return self._client

    def _build_client(self) -> mqtt.Client:
        client = mqtt.Client(
            callback_api_version=mqtt.CallbackAPIVersion.VERSION2,
            client_id=self._settings.client_id,
        )
        if self._settings.mqtt_username:
            client.username_pw_set(self._settings.mqtt_username, self._settings.mqtt_password)
        client.reconnect_delay_set(min_delay=1, max_delay=15)
        client.on_connect = self._on_connect
        client.on_message = self._on_message
        return client

    # -- MQTT callbacks ----------------------------------------------------

    def _on_connect(self, client: mqtt.Client, userdata, flags, reason_code, properties=None) -> None:
        if getattr(reason_code, "is_failure", False):
            logger.error("MQTT connection refused: %s", reason_code)
            return

        logger.info("Connected to MQTT broker %s:%s", self._settings.mqtt_host, self._settings.mqtt_port)
        for machine_code in self._settings.machines:
            topic = self._settings.commands_topic(machine_code)
            client.subscribe(topic, qos=1)
            logger.info("Subscribed to %s", topic)

    def _on_message(self, client: mqtt.Client, userdata, message: mqtt.MQTTMessage) -> None:
        machine_code = self._machine_from_topic(message.topic)
        if machine_code is None:
            return

        try:
            payload = json.loads(message.payload.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            logger.warning("Ignoring invalid JSON command on %s", message.topic)
            return

        if not isinstance(payload, dict):
            logger.warning("Ignoring non-object command on %s", message.topic)
            return

        self._commands.put(_Command(machine_code=machine_code, payload=payload))

    def _machine_from_topic(self, topic: str) -> str | None:
        parts = topic.split("/")
        if len(parts) == 3 and parts[0] == self._settings.topic_prefix and parts[2] == "commands":
            return parts[1]
        return None

    # -- simulation loop ---------------------------------------------------

    def start(self) -> None:
        self._client.connect(self._settings.mqtt_host, self._settings.mqtt_port, keepalive=30)
        self._client.loop_start()

    def stop(self) -> None:
        self._stopping.set()
        self._client.loop_stop()
        self._client.disconnect()

    def run_forever(self) -> None:
        self.start()
        logger.info(
            "Simulator running for %s (tick=%.2fs, timeScale=%.2f)",
            ", ".join(self._settings.machines),
            self._settings.tick_seconds,
            self._settings.time_scale,
        )
        next_tick = time.monotonic()
        try:
            while not self._stopping.is_set():
                next_tick += self._settings.tick_seconds
                self.step(self._settings.tick_seconds * self._settings.time_scale)
                sleep_for = next_tick - time.monotonic()
                if sleep_for > 0:
                    time.sleep(sleep_for)
        except KeyboardInterrupt:
            logger.info("Simulator interrupted.")
        finally:
            self.stop()

    def step(self, dt: float) -> None:
        """Process queued commands and advance every active machine by ``dt``."""
        self._drain_commands()
        for session_id, simulator in list(self._machines.items()):
            simulator.tick(dt)
            if simulator.terminal:
                self._machines.pop(session_id, None)

    def _drain_commands(self) -> None:
        while True:
            try:
                command = self._commands.get_nowait()
            except queue.Empty:
                return
            self._handle_command(command)

    def _handle_command(self, command: _Command) -> None:
        payload = command.payload
        action = str(payload.get("command", "")).strip().lower()
        session_id = payload.get("sessionId")
        machine_code = payload.get("machineCode") or command.machine_code

        if not session_id:
            logger.warning("Ignoring %s command without sessionId", action)
            return

        if action == "start":
            if session_id in self._machines:
                logger.warning("Session %s is already running; ignoring duplicate start", session_id)
                return

            config_payload = payload.get("config") or {}
            simulator = MachineSimulator(
                SimulationConfig(
                    session_id=session_id,
                    machine_code=machine_code,
                    target_count=int(config_payload.get("targetCount", 20)),
                    planned_minutes=int(config_payload.get("plannedMinutes", 2)),
                    fault_profile=str(config_payload.get("faultProfile", "none")),
                    ideal_cycle_time_seconds=float(
                        config_payload.get("idealCycleTimeSeconds", 6.0)
                    ),
                    cutting_speed_pct=int(config_payload.get("cuttingSpeedPct", 100)),
                    feed_pct=int(config_payload.get("feedPct", 100)),
                    simulation_speed=int(config_payload.get("simulationSpeed", 1)),
                    machine_type=str(config_payload.get("machineType", "Milling")),
                ),
                emit=lambda event_type, data: self._publish(
                    machine_code,
                    session_id,
                    event_type,
                    data,
                    self._machines[session_id].elapsed_seconds if session_id in self._machines else 0.0,
                ),
            )
            self._machines[session_id] = simulator
            logger.info(
                "Starting session %s on %s (target=%s, profile=%s, speed=%s%%)",
                session_id,
                machine_code,
                simulator.config.target_count,
                simulator.config.fault_profile,
                simulator.config.cutting_speed_pct,
            )
            simulator.start()
            return

        simulator = self._machines.get(session_id)
        if simulator is None:
            logger.warning("No active simulation for session %s (%s)", session_id, action)
            return

        simulator.apply_command(action)
        if simulator.terminal:
            self._machines.pop(session_id, None)

    # -- publishing --------------------------------------------------------

    def _publish(
        self, machine_code: str, session_id: str, event_type: str, data: dict, elapsed_seconds: float = 0.0
    ) -> None:
        envelope = EventEnvelope.create(machine_code, session_id, event_type, data, elapsed_seconds)
        topic = self._settings.events_topic(machine_code)
        result = self._client.publish(topic, json.dumps(envelope.to_dict()), qos=1)
        if result.rc != mqtt.MQTT_ERR_SUCCESS:
            logger.warning("Failed to publish %s to %s (rc=%s)", event_type, topic, result.rc)
