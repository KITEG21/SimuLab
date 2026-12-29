# MQTT contract

## Topics

| Direction | Topic | QoS | Retained |
| --- | --- | --- | --- |
| Simulator → API | `cnc/{machineCode}/events` | 1 | No |
| API → simulator | `cnc/{machineCode}/commands` | 1 | No |

Seeded machines: `mill-01`, `mill-02`, `lathe-01`. The prefix is configurable with `Simulation:TopicPrefix` in the API and `TOPIC_PREFIX` in the simulator.

The API subscribes to `cnc/+/events` when it connects. The simulator subscribes to `cnc/{code}/commands` for each active machine.

## Event envelope

```json
{
  "eventId": "0f3a3f7c-67b1-4c37-9a1e-5f3c37a1c9b2",
  "machineCode": "mill-01",
  "sessionId": "b0f4e0c5-4a32-4c31-8c2a-9f0a8f8a7a11",
  "type": "production.cycle",
  "occurredAt": "2026-12-11T18:45:12.431Z",
  "data": {
    "count": 1,
    "scrapCount": 0,
    "cycleSeconds": 6.2
  }
}
```

- `eventId` must be unique. The API ignores duplicates and answers `duplicate` when ingested over HTTP.
- `machineCode` must exist in the database.
- `sessionId` is required for session, production, downtime and alarm events.
- `occurredAt` is normalised to UTC if it is empty.
- `data` is type-specific and is stored as `jsonb`.

## Event types

| Type | `data` | Effect in the API |
| --- | --- | --- |
| `session.started` | `{ "targetCount": 24 }` | Marks the machine as running and updates `lastEventAt` |
| `state.changed` | `{ "state": "Running" }` | Updates the operating state (`Running`, `Paused`, `Idle`, `Alarm`, `Maintenance`) |
| `production.cycle` | `{ "count": 1, "scrapCount": 0, "cycleSeconds": 6.2 }` | Adds production, creates a `ProductionRecord` and recalculates OEE |
| `alarm.raised` | `{ "code": "SPINDLE_OVERLOAD", "severity": "Critical", "message": "...", "source": "simulator" }` | Creates an alarm and puts the machine in `Alarm` |
| `alarm.cleared` | `{ "code": "SPINDLE_OVERLOAD" }` | Closes the most recent active alarm with that code |
| `downtime.started` | `{ "reason": "Spindle overload", "category": "Unplanned" }` | Opens a `DowntimeRecord`; `Planned` → `Maintenance`, otherwise → `Alarm` |
| `downtime.ended` | `{ "reason": "Spindle overload" }` | Closes the open stop and adds its seconds to the session |
| `telemetry` | `{ "spindleRpm": 7800, "temperatureC": 41.2, "vibrationMmS": 1.4, "loadPct": 58, "totalCount": 12, "goodCount": 12 }` | Broadcast over SignalR; only stored if `PersistTelemetryEvents=true` |
| `session.completed` | `{ "reason": "Production target reached", "totalCount": 24, "goodCount": 23 }` | Completes the session, takes a final snapshot and frees the machine |
| `fault.injected` | `{ "fault": "Scheduled preventive maintenance", "code": "PLANNED_MAINTENANCE", "severity": "Info", "message": "..." }` | Audited and broadcast; useful for the lab and the explorer challenge |

## Commands

Envelope sent by the API to the simulator:

```json
{
  "command": "start",
  "machineCode": "mill-01",
  "sessionId": "b0f4e0c5-4a32-4c31-8c2a-9f0a8f8a7a11",
  "config": {
    "targetCount": 24,
    "plannedMinutes": 5,
    "faultProfile": "random",
    "idealCycleTimeSeconds": 6,
    "cuttingSpeedPct": 100,
    "feedPct": 100,
    "simulationSpeed": 1,
    "machineType": "Milling"
  },
  "issuedAt": "2026-12-11T18:45:00.000Z"
}
```

| Command | Effect |
| --- | --- |
| `start` | Creates the session's simulator and emits `session.started` |
| `pause` | Pauses progress; emits `state.changed` |
| `resume` | Resumes production |
| `tool-change` | On the next tick starts an 8 s unplanned stop and replaces the tool (wear back to 0) |
| `stop` | Stops the session from the simulator |
| `reset` | Discards the local simulator |

Only `start` needs `config`; in every other case the simulator uses the `sessionId` to find the active session.

## Process model

Both implementations (`CuttingProcess` in .NET and `cnc_simulator/process.py`) share the same constants:

- **Real cycle** = ideal cycle × (0.35 + 0.65 × 1.3² / (v · f)), with v and f relative to nominal. The ideal cycle corresponds to Vc and f at 130 %.
- **Wear per part** = profile base × v³ × f / tool life (extended Taylor, n = 0.25 and a = 0.5).
- **Tool life**: each new tool draws its relative life (normal, σ = 0.25, between 0.55 and 1.5). The part counter does not predict breakage; the vibration does.
- **Roughness** Ra = 2.0 µm × f²; above 0.95 × 3.2 µm rejects appear.
- **Scrap** = base rate + sensitivity × wear³ + roughness rejects.
- **Simulated time**: each event carries `elapsedSeconds` (active seconds of the session). The API measures OEE and stop durations with that clock. Accelerated sessions advance in 1 s sub-steps, so they give the same result at ×1 as at ×10.
- **Telemetry**: rpm ∝ Vc (8000 rpm nominal on the mill, 2400 on the lathe); vibration, load and temperature grow with wear. Each sample includes `partsSinceToolChange`.
- With wear ≥ 0.6 the `TOOL_WEAR` alarm is raised (`Warning`, the machine keeps cutting). With wear ≥ 1 the tool breaks: critical `SPINDLE_OVERLOAD` alarm and a 20 s unplanned stop; after the repair the tool is new.
- When the planned window runs out the order closes with what was produced (`Planned time elapsed`).

## Fault profiles

| Profile | Behaviour |
| --- | --- |
| `none` | Slow wear (0.012 per part at nominal Vc); base scrap 0.4 % |
| `random` | Base scrap 2 %; occasional chip jams with a critical `RANDOM_STOP` alarm (6–14 s) |
| `breakdown` | The tool starts at 50 % wear: without a timely change, it breaks after a few parts |
| `quality-drift` | Fast wear (0.04 per part) and scrap very sensitive to wear |
| `planned-maintenance` | An 8 s planned stop at 25 % of the batch, including a tool change |

## Try the flow

```bash
# Listen to the events of every machine (read-only account)
mosquitto_sub -h localhost -u lab -P lab -t 'cnc/+/events' -v

# Publish a manual event: only the simulator account can do it
mosquitto_pub -h localhost -u simulab-simulator -P "$MQTT_SIMULATOR_PASSWORD" -t 'cnc/mill-01/events' -q 1 -m '{
  "eventId": "11111111-1111-1111-1111-111111111111",
  "machineCode": "mill-01",
  "sessionId": "b0f4e0c5-4a32-4c31-8c2a-9f0a8f8a7a11",
  "type": "telemetry",
  "occurredAt": "2026-12-11T18:45:12Z",
  "data": { "spindleRpm": 7200, "loadPct": 55 }
}'
```

> A manual event with a non-existent or inactive `sessionId` is rejected or ignored depending on its type. To see the full flow, start a session from the UI or publish the `start` command.

## Simulator configuration

| Variable | Default | Description |
| --- | --- | --- |
| `MQTT_HOST` | `localhost` | Broker host |
| `MQTT_PORT` | `1883` | Port |
| `MQTT_USERNAME` / `MQTT_PASSWORD` | empty | Credentials (in Docker Compose, `simulab-simulator` and `MQTT_SIMULATOR_PASSWORD`) |
| `MQTT_CLIENT_ID` | `simulab-simulator` | Client ID |
| `TOPIC_PREFIX` | `cnc` | Topic prefix |
| `MACHINES` | `mill-01,mill-02,lathe-01` | Machines to simulate |
| `TICK_SECONDS` | `1.0` | Loop interval |
| `SIMULATOR_TIME_SCALE` | `1.0` | Acceleration of simulated time |
| `LOG_LEVEL` | `INFO` | Log level |

## HTTP fallback

For environments where the simulator cannot reach the broker, there is `POST /api/ingest/events` with the `X-Ingest-Key` header. It accepts the same envelope and returns:

- `202 Accepted` for applied events.
- `200 OK` with `outcome: "Duplicate"` for duplicates.
- `400 Bad Request` for invalid events.
- `401 Unauthorized` if the key does not match.

The MQTT route is the recommended one for the demo; the HTTP route is for one-off integrations and tests.

## Security

The bundled broker **does not accept anonymous clients**. Passwords are generated at start-up from environment variables (`infra/mosquitto/entrypoint.sh`), and an ACL limits what each account can do:

| Account | Reads | Writes |
| --- | --- | --- |
| `simulab-api` | `cnc/+/events` | `cnc/+/commands` |
| `simulab-simulator` | `cnc/+/commands` | `cnc/+/events` |
| `lab` | `cnc/+/events` | — |

The `lab` account is for the IIoT lab: students can watch the traffic, but cannot inject events or stop other people's sessions. In Docker Compose, port 1883 only listens on `127.0.0.1`.

For a real deployment, add TLS to the listener, change the default passwords (`MQTT_API_PASSWORD`, `MQTT_SIMULATOR_PASSWORD`, `MQTT_LAB_PASSWORD`) and keep HTTP ingestion behind the internal network while rotating `X-Ingest-Key`.
