"""Wire contract shared with the .NET API."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

SESSION_STARTED = "session.started"
STATE_CHANGED = "state.changed"
PRODUCTION_CYCLE = "production.cycle"
ALARM_RAISED = "alarm.raised"
ALARM_CLEARED = "alarm.cleared"
DOWNTIME_STARTED = "downtime.started"
DOWNTIME_ENDED = "downtime.ended"
TELEMETRY = "telemetry"
SESSION_COMPLETED = "session.completed"
FAULT_INJECTED = "fault.injected"

EVENT_TYPES = frozenset(
    {
        SESSION_STARTED,
        STATE_CHANGED,
        PRODUCTION_CYCLE,
        ALARM_RAISED,
        ALARM_CLEARED,
        DOWNTIME_STARTED,
        DOWNTIME_ENDED,
        TELEMETRY,
        SESSION_COMPLETED,
        FAULT_INJECTED,
    }
)

FAULT_PROFILES = frozenset(
    {"none", "random", "breakdown", "quality-drift", "planned-maintenance"}
)


def utc_now() -> str:
    """ISO-8601 timestamp with a ``Z`` suffix, parseable by DateTimeOffset."""
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


@dataclass(frozen=True)
class EventEnvelope:
    event_id: str
    machine_code: str
    session_id: str | None
    type: str
    occurred_at: str
    data: dict[str, Any] = field(default_factory=dict)
    elapsed_seconds: float | None = None

    @classmethod
    def create(
        cls,
        machine_code: str,
        session_id: str | None,
        event_type: str,
        data: dict[str, Any] | None = None,
        elapsed_seconds: float | None = None,
    ) -> "EventEnvelope":
        if event_type not in EVENT_TYPES:
            raise ValueError(f"Unknown event type '{event_type}'.")
        return cls(
            event_id=str(uuid4()),
            machine_code=machine_code,
            session_id=session_id,
            type=event_type,
            occurred_at=utc_now(),
            data=data or {},
            elapsed_seconds=elapsed_seconds,
        )

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "eventId": self.event_id,
            "machineCode": self.machine_code,
            "sessionId": self.session_id,
            "type": self.type,
            "occurredAt": self.occurred_at,
            "data": self.data,
        }
        # Simulated clock: lets the API measure OEE consistently in accelerated sessions.
        if self.elapsed_seconds is not None:
            payload["elapsedSeconds"] = round(self.elapsed_seconds, 3)
        return payload
