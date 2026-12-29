# Architecture

## Overview

The solution separates the educational and industrial domain from the infrastructure and the HTTP API, and keeps the simulation behind an interface so it can run in-process or over MQTT.

```text
SimuLab.Domain
  ├─ Learning: LearningPath, Course, Lesson, LessonProgress, Assessment...
  ├─ Machines: Machine, SimulationSession, MachineEvent, Alarm, Downtime, CuttingProcess...
  ├─ Oee: OeeCalculator
  ├─ Challenges: Challenge, ChallengeAttempt, ChallengeEvaluator
  └─ Users: User, UserRoles

SimuLab.Infrastructure
  ├─ Persistence: AppDbContext, EF configurations, content loader, seeders and migrations
  ├─ Auth: BCrypt + JWT
  ├─ Services: Auth, Academy, Simulation, Oee, Challenge, Progress, Class, G-code interpreter, lesson tasks
  ├─ Simulation: EmbeddedSimulationGateway / MqttSimulationGateway
  ├─ Ingestion: EventIngestionService
  └─ Hosted: OeeMonitorService, SessionWatchdogService, TelemetryRetentionService

SimuLab.Api
  ├─ REST controllers
  ├─ SignalR FactoryHub + SignalRRealtimePublisher
  ├─ DTOs + mapping
  └─ JWT, CORS, rate limiting, error middleware, Scalar/OpenAPI

SimuLab.Tests
  └─ Integration tests with WebApplicationFactory + EF InMemory, domain and content tests
```

Dependencies: `Api → Infrastructure → Domain`. The domain knows nothing about EF Core, HTTP or MQTT.

## Lifecycle of a simulation

1. The operator sets `targetCount`, `plannedMinutes`, `faultProfile`, cutting speed, feed and simulation speed in the frontend.
2. `POST /api/machines/{id}/sessions` creates a `SimulationSession` and checks that the user has no other active session on that machine.
3. `ISimulationGateway.PublishCommandAsync` sends `start`:
   - **Embedded**: the C# engine creates an in-memory simulator.
   - **MQTT**: it is published on `cnc/{code}/commands` and the Python simulator consumes it.
4. The simulator emits events (`session.started`, `production.cycle`, `telemetry`, alarms, stops...).
5. `EventIngestionService` validates, deduplicates by `eventId`, applies the event to the aggregate, persists it and publishes it over SignalR.
6. `OeeMonitorService` takes periodic snapshots; `SessionWatchdogService` closes inactive sessions.
7. When the target is reached or the session is stopped, a final snapshot is stored and the machine is freed.

## Data model

| Table | Purpose |
| --- | --- |
| `users` | Operators and roles (`Student`, `Instructor`, `Admin`) |
| `learning_paths`, `courses`, `lessons` | Hierarchical academic content |
| `lesson_progresses`, `lesson_task_progress` | State, time and completion date per user/lesson; attempts per exercise |
| `assessments`, `assessment_questions`, `assessment_attempts` | Assessments, options and grading |
| `machines` | Physical/virtual catalogue |
| `simulation_sessions` | Production orders with counters, stops and the state of the learner's machine instance |
| `machine_events` | Append-only audit of simulator events |
| `production_records` | Good/scrap batches |
| `downtime_records` | Planned and unplanned stops, with the reason the operator classifies |
| `alarms` | Alarms with severity and lifecycle |
| `oee_snapshots` | History of availability, performance, quality and OEE |
| `challenges`, `challenge_attempts` | Challenges, criteria and evaluations |

Relevant indexes and constraints:

- `machine_events.event_id` is unique → idempotent ingestion.
- `(user_id, active_machine_id)` on `simulation_sessions` is unique when not null → one active session per learner and machine.
- Indexes on `machine_id + occurred_at` for history and feed queries.
- Enums stored as text; JSON payloads as `jsonb`.

## Business rules

### Session

- A learner can only have one active session per machine.
- `Pause`/`Resume` change the state of the session and of the learner's machine instance.
- `Stop` closes the order and keeps the counters.
- `Complete` happens when the target is reached, when the time runs out or through the watchdog.
- An open stop is closed before the final snapshot is calculated.

### OEE

The OEE of an order is measured over **the time the order occupies the machine**. When the simulator reports its clock (`elapsedSeconds` on every event), that simulated time is used, which lets sessions be sped up without distorting the result; otherwise, the wall clock since the start is used, excluding pauses. Stops in progress are counted before they end. `plannedMinutes` is the maximum window of the order, not the denominator.

```text
Window                     = active time of the order (excluding pauses)
Planned production time    = max(0, window − planned downtime)
Operating time             = max(0, planned − unplanned downtime)

Availability = operating / planned
Performance  = (ideal cycle × total parts) / operating
Quality      = good parts / total parts
OEE          = availability × performance × quality
```

The three factors are clamped to `[0, 1]`; the DTOs expose them as percentages. The calculation lives in `OeeCalculator` and does not depend on EF Core.

### Challenges

`ChallengeEvaluator` evaluates each completed session separately against declarative criteria (`gte`, `lte`, `eq`). A challenge is passed when enough sessions (the `SessionsCompleted` criterion, one by default) meet every other criterion at once with their final values; that way history does not penalise a new result and a single spike does not pass a challenge. Each attempt stores its result, so the history is auditable even if sessions change later.

## Idempotent ingestion

`EventIngestionService` is the only write path for events. Events of the same session are applied in order (64 locks striped by session); events of different sessions are processed in parallel. `TelemetryRetentionService` deletes telemetry older than `Simulation:TelemetryRetentionDays` days (7 by default) every hour and keeps production, alarms, stops and snapshots.

1. Rejects an empty `eventId` or unknown types.
2. Checks for duplicates by `eventId`.
3. Resolves machine and session.
4. Applies the event to the aggregate (production, state, alarms, stops...).
5. Inserts the audit row and saves.
6. Publishes SignalR notifications (`MachineEvent`, `Production`, `OeeUpdated`, `Alarm`, `Downtime`, `SessionState`).

The striped locks serialise the read-check-write sequence within an instance; the unique index protects against duplicates across instances. Telemetry can be left unpersisted (`PersistTelemetryEvents=false`) but is always broadcast live.

## One machine instance per learner

The catalogue machines are shared templates, but every learner works on their own virtual instance. The constraint is "one active session per **user** and machine" (unique index on `(UserId, ActiveMachineId)`), so a whole class can use the lathe at the same time. The operating state (running, alarm, maintenance) is stored on the session (`SimulationSession.MachineState`). Every machine query (events, alarms, stops, OEE history) and every real-time notification is filtered by user.

## Content

Lessons, question banks and challenges live in `content/` (Markdown with front matter and JSON; see `content/README.md`). `ContentLoader` loads them at start-up and the seeder syncs them with the database without touching progress. In Docker Compose the folder is mounted into the API, so editing and restarting is enough to update the academy. The content tests enforce the writing rules and the loader reports the exact file if something is malformed.

Lesson exercises are graded on the server (`LessonTasks`): the API sends the Markdown without answers or solutions, stores the attempts in `lesson_task_progress` and does not allow a lesson to be completed with exercises pending. G-code objectives are run through `GcodeInterpreter.cs`, a twin of the viewer's `gcode.ts`; both are tested against the same fixtures (`frontend/src/lib/gcode-fixtures.json`).

## Real time

`FactoryHub` is an authenticated hub. The client sends the JWT as a query string (`access_token`) because the WebSocket handshake does not allow custom headers. The frontend:

- only receives the notifications of its own sessions (`Clients.User`, identified by the `nameidentifier` claim);
- listens to `MachineEvent`, `Telemetry`, `Production`, `Alarm`, `Downtime`, `OeeUpdated` and `SessionState`;
- keeps a bounded buffer of events and telemetry;
- invalidates React Query queries with throttling so the API is not flooded.

## Authentication

- Sign-up/sign-in with BCrypt.
- HS256 JWT with `sub`, `nameidentifier`, `name`, `role`, `email`.
- Issuer, audience, expiry and signature validation.
- The frontend stores the token in `localStorage`, attaches it to every request and signs out on a `401`.
- Sign-in, sign-up and demo creation are rate-limited per client IP (`RateLimiting:AuthPermitLimit`); behind a proxy the IP comes from `X-Forwarded-For` (`ASPNETCORE_FORWARDEDHEADERS_ENABLED`).
- Roles: `Student` by default and `Instructor` for the emails in `Auth:InstructorEmails` (class view).

## Simulation modes

| Mode | Use | Dependencies |
| --- | --- | --- |
| `Embedded` | Local development, tests, demo without a broker | None |
| `Mqtt` | Docker Compose / industrial integration | Mosquitto + Python simulator |

Both implement `ISimulationGateway` and produce the same event contract, so the API and the frontend do not change.

## Testing strategy

- **Backend** (76 tests, xUnit): integration tests start the real pipeline with EF InMemory and a no-op gateway (auth, catalogue, academy, assessments with random draws and hidden solutions, final exams, the simulation lifecycle, idempotency, OEE, tool changes, per-session challenges, the class view, guest demo accounts, account deletion and the proxy-aware rate limit); domain tests cover the cutting model, the OEE window with pauses and open stops, and the challenge evaluator; content tests enforce the writing rules (banks of 15 or more questions, valid generators, the correct option not standing out by length, well-formed exercises and G-code objectives); the embedded simulator is advanced tick by tick against a fake ingestion service (×1 versus ×10, tool change, simulated clock); and the G-code interpreter runs the shared fixtures.
- **Simulator** (21 tests, pytest): the engine (cycle from Vc and f, wear, life spread, roughness, warning and breakage, tool change, accelerated sessions identical to ×1, planned window, contract). One test reads `CuttingProcess.cs` and compares its constants with the Python ones; .NET and Python also check the same reference values.
- **Frontend** (36 tests, Vitest): G-code interpreter (with the fixtures shared with the server), process model, lesson tasks, the PLC engine and the content widgets, plus `tsc -b`, the production build and `oxlint`.
- **CI**: GitHub Actions runs the three suites, the frontend build and lint on every push and pull request.

## Known limits and next steps

- There is an instructor role, but no groups: an instructor sees every student in the instance.
- The Python simulator is only deterministic when `seed` is set (the tests do so); normal runs use a random seed.
- Snapshots are taken on a timer and when a session closes; richer analytical history would need per-shift aggregations.
- There are no refresh tokens; the token lasts 12 hours as a demo setting.
- The Compose deployment is single-instance; deduplication across replicas relies on PostgreSQL's unique index.
