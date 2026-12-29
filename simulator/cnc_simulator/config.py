"""Runtime configuration, read from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass, field


def _env_float(name: str, default: float) -> float:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    return float(raw)


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    return int(raw)


@dataclass(frozen=True)
class Settings:
    mqtt_host: str = "localhost"
    mqtt_port: int = 1883
    mqtt_username: str | None = None
    mqtt_password: str | None = None
    client_id: str = "cnc-academy-simulator"
    topic_prefix: str = "cnc"
    machines: tuple[str, ...] = ("mill-01", "mill-02", "lathe-01")
    tick_seconds: float = 1.0
    time_scale: float = 1.0
    log_level: str = "INFO"

    @classmethod
    def from_env(cls) -> "Settings":
        machines_raw = os.getenv("MACHINES", "mill-01,mill-02,lathe-01")
        machines = tuple(code.strip() for code in machines_raw.split(",") if code.strip())
        return cls(
            mqtt_host=os.getenv("MQTT_HOST", "localhost"),
            mqtt_port=_env_int("MQTT_PORT", 1883),
            mqtt_username=os.getenv("MQTT_USERNAME") or None,
            mqtt_password=os.getenv("MQTT_PASSWORD") or None,
            client_id=os.getenv("MQTT_CLIENT_ID", "cnc-academy-simulator"),
            topic_prefix=os.getenv("TOPIC_PREFIX", "cnc"),
            machines=machines or ("mill-01", "mill-02", "lathe-01"),
            tick_seconds=max(0.25, _env_float("TICK_SECONDS", 1.0)),
            time_scale=max(0.1, _env_float("SIMULATOR_TIME_SCALE", 1.0)),
            log_level=os.getenv("LOG_LEVEL", "INFO").upper(),
        )

    def events_topic(self, machine_code: str) -> str:
        return f"{self.topic_prefix}/{machine_code}/events"

    def commands_topic(self, machine_code: str) -> str:
        return f"{self.topic_prefix}/{machine_code}/commands"
