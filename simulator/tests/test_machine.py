from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from cnc_simulator import contract, process
from cnc_simulator.machine import MachineSimulator, SimulationConfig


def build(
    profile: str = "none",
    target: int = 10,
    cycle: float = 2.0,
    planned: int = 2,
    speed: int = process.MAX_PCT,
    feed: int = process.MAX_PCT,
    seed: int = 7,
    machine_type: str = "Milling",
    simulation_speed: int = 1,
) -> tuple[MachineSimulator, list[tuple[str, dict[str, Any]]]]:
    """At maximum speed and feed the real cycle equals the ideal one, which keeps timings easy to reason about."""
    events: list[tuple[str, dict[str, Any]]] = []
    simulator = MachineSimulator(
        SimulationConfig(
            session_id="session-1",
            machine_code="mill-01",
            target_count=target,
            planned_minutes=planned,
            fault_profile=profile,
            ideal_cycle_time_seconds=cycle,
            cutting_speed_pct=speed,
            feed_pct=feed,
            simulation_speed=simulation_speed,
            machine_type=machine_type,
            seed=seed,
        ),
        emit=lambda event_type, data: events.append((event_type, data)),
    )
    return simulator, events


def event_types(events: list[tuple[str, dict[str, Any]]]) -> list[str]:
    return [event_type for event_type, _ in events]


def payloads(events: list[tuple[str, dict[str, Any]]], event_type: str) -> list[dict[str, Any]]:
    return [data for kind, data in events if kind == event_type]


def test_start_emits_session_started_state_and_telemetry() -> None:
    simulator, events = build()

    simulator.start()

    assert simulator.status == "Running"
    assert event_types(events) == [
        contract.SESSION_STARTED,
        contract.STATE_CHANGED,
        contract.TELEMETRY,
    ]
    assert events[0][1] == {"targetCount": 10}
    assert events[1][1] == {"state": "Running"}
    assert events[2][1]["partsSinceToolChange"] == 0


def test_tick_produces_parts_and_emits_cycle() -> None:
    simulator, events = build(cycle=2.0)

    simulator.start()
    simulator.tick(2.0)

    assert simulator.produced == 1
    production = payloads(events, contract.PRODUCTION_CYCLE)
    assert production == [{"count": 1, "scrapCount": production[0]["scrapCount"], "cycleSeconds": 2.0}]


def test_lower_cutting_speed_lengthens_the_cycle_and_lowers_rpm() -> None:
    fast, _ = build(speed=130, feed=130, cycle=6.0)
    nominal, events = build(speed=100, feed=100, cycle=6.0, machine_type="Turning")

    assert fast.cycle_seconds == 6.0
    assert abs(nominal.cycle_seconds - 8.691) < 1e-9

    nominal.start()
    rpm = payloads(events, contract.TELEMETRY)[0]["spindleRpm"]
    assert 2350 <= rpm <= 2450


def test_pause_stops_production_until_resume() -> None:
    simulator, events = build(cycle=1.0)

    simulator.start()
    simulator.apply_command("pause")
    simulator.tick(10.0)

    assert simulator.produced == 0
    assert simulator.status == "Paused"
    assert contract.PRODUCTION_CYCLE not in event_types(events)

    simulator.apply_command("resume")
    simulator.tick(1.0)

    assert simulator.status == "Running"
    assert simulator.produced == 1


def test_session_completes_when_target_is_reached() -> None:
    simulator, events = build(target=2, cycle=1.0)

    simulator.start()
    simulator.tick(1.0)
    simulator.tick(1.0)

    assert simulator.status == "Completed"
    assert simulator.terminal
    completed = payloads(events, contract.SESSION_COMPLETED)
    assert len(completed) == 1
    assert completed[0]["totalCount"] == 2
    assert completed[0]["reason"] == "Objetivo de producción alcanzado"


def test_session_closes_when_the_planned_window_runs_out() -> None:
    simulator, events = build(target=1000, cycle=1.0, planned=1)

    simulator.start()
    for _ in range(60):
        simulator.tick(1.0)

    assert simulator.status == "Completed"
    assert payloads(events, contract.SESSION_COMPLETED)[0]["reason"] == "Tiempo planificado agotado"


def test_wear_warning_precedes_tool_breakage() -> None:
    simulator, events = build(profile="breakdown", target=50, cycle=1.0, planned=10)

    simulator.start()
    for _ in range(40):
        simulator.tick(1.0)
        if simulator.downtime is not None:
            break

    alarms = payloads(events, contract.ALARM_RAISED)
    assert [alarm["code"] for alarm in alarms] == ["TOOL_WEAR", "SPINDLE_OVERLOAD"]
    assert alarms[0]["severity"] == "Warning"
    assert alarms[1]["severity"] == "Critical"
    assert payloads(events, contract.DOWNTIME_STARTED)[0] == {
        "reason": "Rotura de herramienta: sobrecarga del husillo",
        "category": "Unplanned",
    }

    produced_before = simulator.produced
    simulator.tick(25.0)

    assert simulator.downtime is None
    assert simulator.tool_wear == 0.0
    cleared = [data["code"] for data in payloads(events, contract.ALARM_CLEARED)]
    assert "SPINDLE_OVERLOAD" in cleared and "TOOL_WEAR" in cleared
    assert simulator.produced == produced_before


def test_tool_change_prevents_the_breakdown() -> None:
    simulator, events = build(profile="breakdown", target=40, cycle=1.0, planned=10)

    simulator.start()
    for _ in range(200):
        if simulator.terminal:
            break
        if simulator.wear_warning_active and simulator.downtime is None:
            simulator.apply_command("tool-change")
        simulator.tick(1.0)

    assert simulator.status == "Completed"
    assert simulator.produced == 40
    assert "SPINDLE_OVERLOAD" not in [alarm["code"] for alarm in payloads(events, contract.ALARM_RAISED)]
    reasons = [stop["reason"] for stop in payloads(events, contract.DOWNTIME_STARTED)]
    assert reasons and all(reason == "Cambio de herramienta (operador)" for reason in reasons)


def test_vibration_rises_with_tool_wear() -> None:
    simulator, events = build(profile="quality-drift", target=30, cycle=1.0, speed=100, feed=100, planned=10)

    simulator.start()
    for _ in range(40):
        simulator.tick(1.0)

    vibration = [sample["vibrationMmS"] for sample in payloads(events, contract.TELEMETRY) if sample["spindleRpm"] > 0]
    assert vibration[-1] > vibration[0] + 1.0


def test_planned_maintenance_is_planned_and_replaces_the_tool() -> None:
    simulator, events = build(profile="planned-maintenance", target=4, cycle=1.0)

    simulator.start()
    simulator.tick(1.0)
    simulator.tick(1.0)

    assert contract.FAULT_INJECTED in event_types(events)
    started = payloads(events, contract.DOWNTIME_STARTED)
    assert started and started[0]["category"] == "Planned"

    simulator.tick(10.0)
    assert simulator.tool_wear == 0.0


def test_stop_emits_idle_and_terminates() -> None:
    simulator, events = build()

    simulator.start()
    simulator.apply_command("stop")

    assert simulator.status == "Stopped"
    assert simulator.terminal
    assert event_types(events)[-1] == contract.STATE_CHANGED
    assert events[-1][1] == {"state": "Idle"}


DOTNET_MODEL = Path(__file__).resolve().parents[2] / "backend/src/CncAcademy.Domain/Machines/CuttingProcess.cs"

SHARED_CONSTANTS = {
    "MinPct": "MIN_PCT",
    "NominalPct": "NOMINAL_PCT",
    "MaxPct": "MAX_PCT",
    "CuttingShare": "CUTTING_SHARE",
    "WearWarning": "WEAR_WARNING",
    "WearBreakage": "WEAR_BREAKAGE",
    "ToolChangeSeconds": "TOOL_CHANGE_SECONDS",
    "BreakageRepairSeconds": "BREAKAGE_REPAIR_SECONDS",
    "PlannedMaintenanceSeconds": "PLANNED_MAINTENANCE_SECONDS",
    "NominalRaMicrons": "NOMINAL_RA_MICRONS",
    "RaLimitMicrons": "RA_LIMIT_MICRONS",
    "ToolLifeSigma": "TOOL_LIFE_SIGMA",
    "ToolLifeMin": "TOOL_LIFE_MIN",
    "ToolLifeMax": "TOOL_LIFE_MAX",
}


def test_constants_match_the_dotnet_model() -> None:
    """Both simulators must share the model; this reads the C# source so a change on one side fails here."""
    if not DOTNET_MODEL.exists():
        import pytest

        pytest.skip("Fuera del repositorio: no hay código .NET con el que comparar.")
    source = DOTNET_MODEL.read_text(encoding="utf-8")
    found = dict(re.findall(r"public const (?:int|double) (\w+) = ([\d.]+);", source))
    for dotnet_name, python_name in SHARED_CONSTANTS.items():
        assert dotnet_name in found, f"{dotnet_name} missing in CuttingProcess.cs"
        assert float(found[dotnet_name]) == float(getattr(process, python_name)), dotnet_name


def test_golden_values_match_the_dotnet_tests() -> None:
    """Same reference values as DomainModelTests.Golden_values_match_the_python_simulator."""
    assert abs(process.cycle_seconds(6, 100, 100) - 8.691) < 1e-9
    assert abs(process.wear_per_part("quality-drift", 115, 85) - 0.05170975) < 1e-9
    assert abs(process.scrap_probability("quality-drift", 0.5, 130) - 0.124) < 1e-9
    assert abs(process.roughness_microns(115) - 2.645) < 1e-9


def test_feed_costs_less_tool_life_than_speed_but_hurts_roughness() -> None:
    nominal = process.wear_per_part("none", 100, 100)
    assert abs(process.wear_per_part("none", 130, 100) / nominal - 1.3**3) < 1e-9
    assert abs(process.wear_per_part("none", 100, 130) / nominal - 1.3) < 1e-9
    assert process.scrap_probability("none", 0, 115) == process.scrap_probability("none", 0, 100)
    assert 0.05 < process.scrap_probability("none", 0, 130) < 0.08


def test_tool_life_scatters() -> None:
    import random

    rng = random.Random(3)
    lives = [process.draw_tool_life(rng) for _ in range(2000)]
    assert 0.95 < sum(lives) / len(lives) < 1.05
    assert min(lives) < 0.7 and max(lives) > 1.3
    assert all(process.TOOL_LIFE_MIN <= life <= process.TOOL_LIFE_MAX for life in lives)


def test_simulation_speed_scales_simulated_time() -> None:
    simulator, events = build(target=100, cycle=1.0, simulation_speed=10, planned=10)
    simulator.start()
    simulator.tick(1.0)

    assert simulator.elapsed_seconds == 10.0
    assert simulator.produced == 10


def test_accelerated_session_gives_the_same_result() -> None:
    """Sub-steps make x10 identical to x1: same parts, same simulated time, same stops."""
    def run(speed: int) -> tuple[int, int, float, list[str]]:
        simulator, events = build(profile="breakdown", target=30, cycle=2.0, planned=10, speed=100, feed=100,
                                  simulation_speed=speed, seed=11)
        simulator.start()
        while not simulator.terminal:
            simulator.tick(1.0)
        stops = [data["reason"] for kind, data in events if kind == contract.DOWNTIME_STARTED]
        return simulator.produced, simulator.good, simulator.elapsed_seconds, stops

    assert run(1) == run(10)


def test_envelope_carries_the_simulated_clock() -> None:
    envelope = contract.EventEnvelope.create("mill-01", "s", contract.TELEMETRY, {}, elapsed_seconds=12.3456)
    assert envelope.to_dict()["elapsedSeconds"] == 12.346
    assert "elapsedSeconds" not in contract.EventEnvelope.create("mill-01", "s", contract.TELEMETRY, {}).to_dict()


def test_invalid_configuration_is_rejected() -> None:
    for kwargs in ({"profile": "meteor-strike"}, {"speed": 200}, {"feed": 50}, {"simulation_speed": 3}):
        try:
            build(**kwargs)
        except ValueError:
            continue
        raise AssertionError(f"Expected ValueError for {kwargs}")


def test_envelope_matches_the_dotnet_contract() -> None:
    envelope = contract.EventEnvelope.create("mill-01", "session-1", contract.TELEMETRY, {"loadPct": 55})

    payload = envelope.to_dict()

    assert set(payload) == {"eventId", "machineCode", "sessionId", "type", "occurredAt", "data"}
    assert payload["eventId"] == envelope.event_id
    assert payload["machineCode"] == "mill-01"
    assert payload["type"] == "telemetry"
    assert payload["data"] == {"loadPct": 55}
    assert payload["occurredAt"].endswith("Z")


def test_envelope_rejects_unknown_event_type() -> None:
    try:
        contract.EventEnvelope.create("mill-01", None, "made.up")
    except ValueError as error:
        assert "made.up" in str(error)
    else:  # pragma: no cover - defensive
        raise AssertionError("Expected ValueError for an unknown event type")
