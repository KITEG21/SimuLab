"""Educational cutting-process model.

Mirror of ``CncAcademy.Domain.Machines.CuttingProcess`` in the .NET API: keep both in sync so the embedded and
the MQTT simulators behave identically (``tests/test_machine.py`` checks the shared constants).

* Cutting speed and feed (% of the catalogue's nominal values) set rpm, feed rate and the real cycle time.
* Tool wear per part follows the extended Taylor equation V·T^n·f^a = C with n = 0.25 and a = 0.5:
  life T ∝ V^-4·f^-2 and cutting time per part ∝ 1/(V·f), so wear per part ∝ V^3·f.
* Feed sets the roughness (Ra ∝ f²); above the drawing's limit parts are rejected.
* Every tool has its own life (normal scatter around the nominal value), so a parts counter cannot predict
  the failure; vibration follows the real wear and can.
"""

from __future__ import annotations

import random as _random
from dataclasses import dataclass

MIN_PCT = 70
NOMINAL_PCT = 100
MAX_PCT = 130  # the machine's ideal cycle time is defined at maximum speed and feed
CUTTING_SHARE = 0.65

WEAR_WARNING = 0.6
WEAR_BREAKAGE = 1.0

TOOL_CHANGE_SECONDS = 8.0
BREAKAGE_REPAIR_SECONDS = 20.0
PLANNED_MAINTENANCE_SECONDS = 8.0

NOMINAL_RA_MICRONS = 2.0
RA_LIMIT_MICRONS = 3.2

TOOL_LIFE_SIGMA = 0.25
TOOL_LIFE_MIN = 0.55
TOOL_LIFE_MAX = 1.5

SIMULATION_SPEEDS = (1, 2, 5, 10)

# Backwards-compatible names used by speed-only call sites.
MIN_SPEED_PCT = MIN_PCT
NOMINAL_SPEED_PCT = NOMINAL_PCT
MAX_SPEED_PCT = MAX_PCT


def _factor(pct: int) -> float:
    return max(MIN_PCT, min(MAX_PCT, pct)) / NOMINAL_PCT


def is_valid_pct(pct: int) -> bool:
    return MIN_PCT <= pct <= MAX_PCT


is_valid_speed = is_valid_pct


def cycle_seconds(ideal_cycle_seconds: float, speed_pct: int, feed_pct: int = NOMINAL_PCT) -> float:
    """Only the cutting share of the cycle scales, with 1/(Vc·f)."""
    top = MAX_PCT / NOMINAL_PCT
    factor = top * top / (_factor(speed_pct) * _factor(feed_pct))
    return ideal_cycle_seconds * ((1 - CUTTING_SHARE) + CUTTING_SHARE * factor)


def wear_per_part(fault_profile: str, speed_pct: int, feed_pct: int = NOMINAL_PCT) -> float:
    base = {"quality-drift": 0.04, "breakdown": 0.03, "random": 0.015}.get(fault_profile, 0.012)
    v = _factor(speed_pct)
    return base * v * v * v * _factor(feed_pct)


def initial_wear(fault_profile: str) -> float:
    """The breakdown profile starts with a half-worn tool that nobody replaced."""
    return 0.5 if fault_profile == "breakdown" else 0.0


def draw_tool_life(rng: _random.Random) -> float:
    """Life of a new tool relative to the nominal one: normal around 1, clamped."""
    return max(TOOL_LIFE_MIN, min(TOOL_LIFE_MAX, rng.gauss(1.0, TOOL_LIFE_SIGMA)))


def roughness_microns(feed_pct: int) -> float:
    f = _factor(feed_pct)
    return NOMINAL_RA_MICRONS * f * f


def scrap_probability(fault_profile: str, wear: float, feed_pct: int = NOMINAL_PCT) -> float:
    base, sensitivity = {
        "quality-drift": (0.004, 0.45),
        "random": (0.02, 0.2),
        "breakdown": (0.01, 0.2),
        "planned-maintenance": (0.006, 0.2),
    }.get(fault_profile, (0.004, 0.2))
    w = max(0.0, min(1.0, wear))
    roughness = 0.6 * max(0.0, roughness_microns(feed_pct) / RA_LIMIT_MICRONS - 0.95)
    return min(1.0, base + sensitivity * w * w * w + roughness)


def nominal_rpm(machine_type: str) -> float:
    return 2400.0 if machine_type.lower() == "turning" else 8000.0


@dataclass(frozen=True)
class TelemetryReading:
    spindle_rpm: float
    temperature_c: float
    vibration_mm_s: float
    load_pct: float


def telemetry(
    machine_type: str,
    speed_pct: int,
    wear: float,
    cutting: bool,
    rng: _random.Random,
    feed_pct: int = NOMINAL_PCT,
) -> TelemetryReading:
    v = _factor(speed_pct)
    f = _factor(feed_pct)
    w = max(0.0, min(1.0, wear))

    def noise(amplitude: float) -> float:
        return (rng.random() * 2 - 1) * amplitude

    if not cutting:
        return TelemetryReading(
            0.0,
            round(30 + 10 * w + noise(0.3), 1),
            round(0.2 + noise(0.05), 2),
            round(5 + noise(1), 1),
        )

    return TelemetryReading(
        spindle_rpm=round(nominal_rpm(machine_type) * v * (1 + noise(0.01))),
        temperature_c=round(30 + 8 * v + 12 * w + noise(0.5), 1),
        vibration_mm_s=round(0.6 + 0.4 * v * f + 3.2 * w + noise(0.2), 2),
        load_pct=round(35 + 20 * v * f + 30 * w + noise(3), 1),
    )

