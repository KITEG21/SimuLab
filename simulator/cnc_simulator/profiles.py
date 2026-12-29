"""Fault profiles. Their behaviour lives in :mod:`cnc_simulator.process` (wear and scrap) and
:mod:`cnc_simulator.machine` (when stops happen)."""

from __future__ import annotations

from dataclasses import dataclass

FAULT_PROFILES = frozenset(
    {"none", "random", "breakdown", "quality-drift", "planned-maintenance"}
)

RANDOM_STOP_PROBABILITY_PER_TICK = 0.004


@dataclass(frozen=True)
class Stop:
    """A downtime the simulator raises."""

    reason: str
    category: str  # "Planned" | "Unplanned"
    seconds: float
    alarm_code: str | None
    resets_tool: bool
    state: str  # machine state while stopped


def planned_maintenance_due(produced: int, target: int, done: bool) -> bool:
    return not done and target > 0 and produced >= max(1, -(-target * 25 // 100))
