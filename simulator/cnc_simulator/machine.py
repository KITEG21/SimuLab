"""Pure, deterministic machine simulation.

The runner injects an ``emit`` callback so the same logic can publish to MQTT,
to an in-memory list (tests) or to stdout. No paho-mqtt import here on purpose.
Behaviour mirrors the .NET ``EmbeddedSimulationGateway``.
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from typing import Callable

from . import contract, process
from .profiles import RANDOM_STOP_PROBABILITY_PER_TICK, Stop, planned_maintenance_due

EventSink = Callable[[str, dict], None]

TOOL_WEAR_ALARM = "TOOL_WEAR"
SPINDLE_OVERLOAD_ALARM = "SPINDLE_OVERLOAD"


@dataclass(frozen=True)
class SimulationConfig:
    session_id: str
    machine_code: str
    target_count: int
    planned_minutes: int
    fault_profile: str = "none"
    ideal_cycle_time_seconds: float = 6.0
    cutting_speed_pct: int = process.NOMINAL_PCT
    feed_pct: int = process.NOMINAL_PCT
    simulation_speed: int = 1
    machine_type: str = "Milling"
    seed: int | None = None


@dataclass
class _ActiveStop:
    stop: Stop
    remaining: float


@dataclass
class MachineSimulator:
    config: SimulationConfig
    emit: EventSink
    random: random.Random = field(init=False)

    status: str = field(default="Idle", init=False)
    produced: int = field(default=0, init=False)
    good: int = field(default=0, init=False)
    scrap: int = field(default=0, init=False)
    elapsed_seconds: float = field(default=0.0, init=False)
    cycle_accumulator: float = field(default=0.0, init=False)
    ticks_since_telemetry: int = field(default=0, init=False)
    tool_wear: float = field(default=0.0, init=False)
    tool_life: float = field(default=1.0, init=False)
    parts_since_tool_change: int = field(default=0, init=False)
    wear_warning_active: bool = field(default=False, init=False)
    tool_change_requested: bool = field(default=False, init=False)
    downtime: _ActiveStop | None = field(default=None, init=False)
    planned_maintenance_done: bool = field(default=False, init=False)

    def __post_init__(self) -> None:
        if self.config.fault_profile not in contract.FAULT_PROFILES:
            raise ValueError(f"Unknown fault profile '{self.config.fault_profile}'.")
        if self.config.target_count <= 0:
            raise ValueError("target_count must be positive.")
        if self.config.planned_minutes <= 0:
            raise ValueError("planned_minutes must be positive.")
        if self.config.ideal_cycle_time_seconds <= 0:
            raise ValueError("ideal_cycle_time_seconds must be positive.")
        if not process.is_valid_pct(self.config.cutting_speed_pct):
            raise ValueError("cutting_speed_pct must be between 70 and 130.")
        if not process.is_valid_pct(self.config.feed_pct):
            raise ValueError("feed_pct must be between 70 and 130.")
        if self.config.simulation_speed not in process.SIMULATION_SPEEDS:
            raise ValueError("simulation_speed must be 1, 2, 5 or 10.")
        self.random = random.Random(self.config.seed)
        self.tool_wear = process.initial_wear(self.config.fault_profile)
        self.tool_life = process.draw_tool_life(self.random)

    @property
    def cycle_seconds(self) -> float:
        return process.cycle_seconds(
            self.config.ideal_cycle_time_seconds, self.config.cutting_speed_pct, self.config.feed_pct
        )

    # -- lifecycle ---------------------------------------------------------

    @property
    def active(self) -> bool:
        return self.status in ("Running", "Paused")

    @property
    def terminal(self) -> bool:
        return self.status in ("Completed", "Stopped", "Failed")

    def start(self) -> None:
        if self.status != "Idle":
            raise RuntimeError("Simulation already started.")
        self.status = "Running"
        self.emit(contract.SESSION_STARTED, {"targetCount": self.config.target_count})
        self.emit(contract.STATE_CHANGED, {"state": "Running"})
        self._emit_telemetry()

    def apply_command(self, command: str) -> None:
        command = (command or "").strip().lower()
        if command == "pause" and self.status == "Running":
            self.status = "Paused"
            self.emit(contract.STATE_CHANGED, {"state": "Paused"})
        elif command == "resume" and self.status == "Paused":
            self.status = "Running"
            self.emit(contract.STATE_CHANGED, {"state": "Running"})
        elif command == "tool-change" and self.status == "Running":
            # Applied on the next tick, like the embedded simulator.
            self.tool_change_requested = True
        elif command == "stop" and self.active:
            self.status = "Stopped"
            self.emit(contract.STATE_CHANGED, {"state": "Idle"})
        elif command == "reset":
            self.status = "Stopped"

    # -- simulation loop ---------------------------------------------------

    def tick(self, dt: float) -> None:
        """Advance ``dt`` real seconds. Accelerated sessions run several sub-steps of ``dt`` instead of one big
        step, so a session behaves the same at x1 and x10 (a big step would lose time around every stop)."""
        for _ in range(self.config.simulation_speed):
            if not self.active or self.status == "Paused":
                return
            self._step(dt)

    def _step(self, dt: float) -> None:
        if not self.active or self.status == "Paused" or dt <= 0:
            return

        self.elapsed_seconds += dt
        self.ticks_since_telemetry += 1

        if self.downtime is not None:
            self.downtime.remaining -= dt
            if self.downtime.remaining <= 0:
                self._end_downtime()
            self._maybe_telemetry()
            self._maybe_window_elapsed()
            return

        if self._maybe_start_stop():
            return

        self.cycle_accumulator += dt
        produced_now = 0
        scrap_now = 0
        while (
            self.cycle_accumulator >= self.cycle_seconds
            and self.produced < self.config.target_count
            and self.tool_wear < process.WEAR_BREAKAGE
        ):
            self.cycle_accumulator -= self.cycle_seconds
            if self._produce():
                scrap_now += 1
            produced_now += 1

        if produced_now:
            self.emit(
                contract.PRODUCTION_CYCLE,
                {
                    "count": produced_now,
                    "scrapCount": scrap_now,
                    "cycleSeconds": round(self.cycle_seconds, 2),
                },
            )

        if self.tool_wear >= process.WEAR_WARNING and not self.wear_warning_active:
            self.wear_warning_active = True
            self.emit(
                contract.ALARM_RAISED,
                {
                    "code": TOOL_WEAR_ALARM,
                    "severity": "Warning",
                    "message": "Vibración elevada: posible desgaste de herramienta",
                    "source": "condition-monitoring",
                },
            )

        self._maybe_telemetry()

        if self.produced >= self.config.target_count:
            self._complete("Objetivo de producción alcanzado")
            return

        self._maybe_window_elapsed()

    # -- internals ---------------------------------------------------------

    def _produce(self) -> bool:
        is_scrap = self.random.random() < process.scrap_probability(
            self.config.fault_profile, self.tool_wear, self.config.feed_pct
        )
        self.produced += 1
        if is_scrap:
            self.scrap += 1
        else:
            self.good += 1
        # Each tool has its own life: the same parts count wears a short-lived tool faster.
        self.tool_wear += (
            process.wear_per_part(self.config.fault_profile, self.config.cutting_speed_pct, self.config.feed_pct)
            / self.tool_life
        )
        self.parts_since_tool_change += 1
        return is_scrap

    def _maybe_start_stop(self) -> bool:
        profile = self.config.fault_profile

        if self.tool_change_requested:
            self.tool_change_requested = False
            self._start_downtime(
                Stop("Cambio de herramienta (operador)", "Unplanned", process.TOOL_CHANGE_SECONDS, None, True, "Maintenance")
            )
            return True

        if profile == "planned-maintenance" and planned_maintenance_due(
            self.produced, self.config.target_count, self.planned_maintenance_done
        ):
            self.planned_maintenance_done = True
            self._start_downtime(
                Stop("Mantenimiento preventivo programado", "Planned", process.PLANNED_MAINTENANCE_SECONDS, None, True, "Maintenance")
            )
            self.emit(
                contract.FAULT_INJECTED,
                {
                    "fault": "Mantenimiento preventivo programado",
                    "code": "PLANNED_MAINTENANCE",
                    "severity": "Info",
                    "message": "Parada planificada: incluye cambio de herramienta.",
                },
            )
            return True

        if self.tool_wear >= process.WEAR_BREAKAGE:
            self._start_downtime(
                Stop(
                    "Rotura de herramienta: sobrecarga del husillo",
                    "Unplanned",
                    process.BREAKAGE_REPAIR_SECONDS,
                    SPINDLE_OVERLOAD_ALARM,
                    True,
                    "Alarm",
                )
            )
            return True

        if profile == "random" and self.random.random() < RANDOM_STOP_PROBABILITY_PER_TICK:
            self._start_downtime(
                Stop("Atasco de viruta", "Unplanned", 6 + self.random.random() * 8, "RANDOM_STOP", False, "Alarm")
            )
            return True

        return False

    def _start_downtime(self, stop: Stop) -> None:
        self.downtime = _ActiveStop(stop=stop, remaining=max(1.0, stop.seconds))

        if stop.alarm_code:
            self.emit(
                contract.ALARM_RAISED,
                {"code": stop.alarm_code, "severity": "Critical", "message": stop.reason, "source": "simulator"},
            )

        self.emit(contract.DOWNTIME_STARTED, {"reason": stop.reason, "category": stop.category})
        self.emit(contract.STATE_CHANGED, {"state": stop.state})

    def _end_downtime(self) -> None:
        assert self.downtime is not None
        stop = self.downtime.stop
        self.downtime = None
        self.emit(contract.DOWNTIME_ENDED, {"reason": stop.reason})
        if stop.alarm_code:
            self.emit(contract.ALARM_CLEARED, {"code": stop.alarm_code})
        if stop.resets_tool:
            self.tool_wear = 0.0
            self.tool_life = process.draw_tool_life(self.random)
            self.parts_since_tool_change = 0
            if self.wear_warning_active:
                self.wear_warning_active = False
                self.emit(contract.ALARM_CLEARED, {"code": TOOL_WEAR_ALARM})
        self.emit(contract.STATE_CHANGED, {"state": "Running"})

    def _maybe_window_elapsed(self) -> None:
        """The planned window is the plan: when it runs out the order closes with what was produced."""
        if self.elapsed_seconds < self.config.planned_minutes * 60:
            return
        if self.downtime is not None:
            self._end_downtime()
        self._complete("Tiempo planificado agotado")

    def _complete(self, reason: str) -> None:
        if self.wear_warning_active:
            self.wear_warning_active = False
            self.emit(contract.ALARM_CLEARED, {"code": TOOL_WEAR_ALARM})
        self.status = "Completed"
        self.emit(
            contract.SESSION_COMPLETED,
            {"reason": reason, "totalCount": self.produced, "goodCount": self.good},
        )
        self.emit(contract.STATE_CHANGED, {"state": "Idle"})

    def _maybe_telemetry(self) -> None:
        if self.ticks_since_telemetry < 3:
            return
        self.ticks_since_telemetry = 0
        self._emit_telemetry()

    def _emit_telemetry(self) -> None:
        reading = process.telemetry(
            self.config.machine_type,
            self.config.cutting_speed_pct,
            self.tool_wear,
            cutting=self.downtime is None,
            rng=self.random,
            feed_pct=self.config.feed_pct,
        )
        self.emit(
            contract.TELEMETRY,
            {
                "spindleRpm": reading.spindle_rpm,
                "temperatureC": reading.temperature_c,
                "vibrationMmS": reading.vibration_mm_s,
                "loadPct": reading.load_pct,
                "totalCount": self.produced,
                "goodCount": self.good,
                "partsSinceToolChange": self.parts_since_tool_change,
            },
        )
