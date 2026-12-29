# REST API

Full interactive documentation: <http://localhost:5080/docs> (Scalar, generated from OpenAPI at `/openapi/v1.json`).

## Authentication

```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "operator@example.com",
  "displayName": "Operator",
  "password": "Test1234!"
}
```

Response `201`:

```json
{
  "userId": "…",
  "email": "operator@example.com",
  "displayName": "Operator",
  "role": "Student",
  "token": "eyJ…",
  "expiresAt": "2026-12-12T06:00:00Z"
}
```

```http
POST /api/auth/login
{ "email": "operator@example.com", "password": "Test1234!" }
```

Every other endpoint requires:

```http
Authorization: Bearer <token>
```

`GET /api/auth/me` returns the token's profile and `DELETE /api/auth/me` deletes the account with all its progress, batches and attempts (`204`).

```http
POST /api/auth/demo
```

Creates a private guest account (`guest-…@guest.simulab.dev`) with sample learning progress, batch history and challenge results, and returns the same body as sign-in (`201`). Guest accounts are deleted after `Demo:GuestLifetimeHours` (24 by default) and are not listed in the class view. It shares the sign-in rate limit.

### Errors

Domain errors are translated into a uniform JSON body:

```json
{
  "status": 400,
  "message": "Description of the error",
  "traceId": "0HN…"
}
```

Codes: `400` domain/validation, `401` not authenticated or invalid ingest key, `403` forbidden, `404` not found, `409` conflict (for example, an active session), `500` internal error.

## Academy

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/learning/paths` | Paths with the user's progress |
| GET | `/api/learning/paths/{slug}` | Path detail with courses |
| GET | `/api/learning/courses/{slug}` | Course, lessons and assessment |
| GET | `/api/learning/lessons/{id}` | Lesson with Markdown, path and course |
| POST | `/api/learning/lessons/{id}/tasks/{taskKey}/check` | Grades an exercise; body `{ "answer": "3979" }`, or the full program for a G-code objective. If a program is not accepted, `feedback` explains why (a remaining warning, a missing cut or an extra cut) |
| POST | `/api/learning/lessons/{id}/complete` | Marks it completed; body `{ "timeSpentSeconds": 120 }`. `400` if exercises are still unsolved |
| GET | `/api/learning/assessments/{id}` | Assessment with questions and options |
| POST | `/api/learning/assessments/{id}/submit` | Body `{ "attemptToken": "…", "answers": [{ "questionId": "…", "selectedIndex": 2 }, …] }`; returns the score |

`GET /api/learning/assessments/{id}` returns a fresh draw on every call, identified by `attemptToken`: 5 questions from the bank for course assessments (12 for path final exams, `isFinalExam`) (`questionBankSize`, at least 15), with the options **already shuffled by the server**. Parametric questions are generated with different numbers on every draw. Nothing is stored: when grading, the server rebuilds the same draw from the token and rejects (`400`) answers to questions that are not part of it. `selectedIndex` and `correctIndex` refer to the displayed order. Solutions are only returned if the attempt passes, if there was already a pass or from the third attempt onwards (`solutionsRevealed`, `revealAfterAttempts`); until then they come back as `null`.

The lesson is returned **without answers or solutions**: each exercise block carries a key (`id: t1`), and the lesson includes `taskKeys` and `solvedTasks`. Grading returns `{ correct, attempts, solution, pendingTasks }`; `solution` only arrives when the answer is correct or after two wrong attempts.

Seeded slugs: `cnc-fundamentals`, `cnc-programming`, `industrial-automation`, `industry-4-0`, and courses such as `introduction-to-cnc`, `tools-and-parameters`, `essential-gcode`, `from-drawing-to-machine`, `automation-and-control`, `connected-factory`.

### Path final exams

`GET /api/learning/paths/{slug}` includes `finalExam` (or `null`) with its `id`, the bank size, the questions per attempt, the passing score, `locked`, `pendingCourses` (titles of the courses whose assessment is still to be passed), `passed` and `bestScore`. The exam is requested and submitted with the same endpoints as a course assessment. While it is locked, `GET /api/learning/assessments/{id}` returns `locked: true`, `pendingCourses` and no questions, and submitting answers `400`. For exams, `courseId` and `courseSlug` are `null`; `pathSlug` and `pathTitle` identify the path.

## Machines and sessions

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/machines` | The catalogue as the user sees it: state, active session, live OEE and alarms of **their** instance of each machine |
| GET | `/api/machines/{id}` | Machine detail |
| GET | `/api/machines/{id}/oee` | Current OEE of the active session (or the last closed one) |
| GET | `/api/machines/{id}/oee/history?from=` | Historical snapshots |
| GET | `/api/machines/{id}/events?take=50` | Event feed |
| GET | `/api/machines/{id}/alarms?take=50` | Alarms |
| GET | `/api/machines/downtime-reasons` | Stop reason catalogue |
| GET | `/api/machines/{id}/downtimes?take=50` | Stops of the user's sessions on that machine |
| POST | `/api/machines/{id}/downtimes/{downtimeId}/classify` | Body `{ "reasonCode": "breakdown" }`; only the session's operator may classify |
| GET | `/api/machines/{id}/active-session` | `200` with the session or `204` |
| POST | `/api/machines/{id}/sessions` | Starts a batch |
| POST | `/api/machines/{id}/reset` | Closes the session and clears alarms |

Starting a batch:

```json
{
  "targetCount": 24,
  "plannedMinutes": 5,
  "faultProfile": "random",
  "cuttingSpeedPct": 115,
  "feedPct": 100,
  "simulationSpeed": 5
}
```

`faultProfile`: `none`, `random`, `breakdown`, `quality-drift`, `planned-maintenance`.

- `cuttingSpeedPct` and `feedPct` (optional, 70–130, default 100): cutting speed and feed as a percentage of the catalogue nominal values. They set the real cycle (the machine's ideal cycle corresponds to both at 130 %), the wear per part (∝ Vc³·f, extended Taylor) and the roughness (∝ f²; at 130 % feed, rejects appear).
- `simulationSpeed` (optional, 1, 2, 5 or 10): simulated seconds per real second. OEE is measured in simulated time, so the result does not depend on the acceleration.

`POST /api/machines/{id}/sessions` returns `201` with the session. If the user already has an active session on that machine, it returns `409`.

## Simulations

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/simulations?take=20` | The user's sessions |
| GET | `/api/simulations/{id}` | Session + OEE |
| POST | `/api/simulations/{id}/commands` | `{ "command": "pause" \| "resume" \| "stop" \| "reset" \| "tool-change" }`. `tool-change` is only accepted while the session is running and no stop is in progress |
| GET | `/api/simulations/{id}/events?take=100` | Session events |

## Challenges

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/challenges` | Catalogue with criteria, state and best scores |
| GET | `/api/challenges/metrics` | The user's aggregated metrics |
| GET | `/api/challenges/attempts` | Attempts |
| POST | `/api/challenges/{slug}/submit` | Evaluates the user's completed sessions and records the attempt |

Each challenge is evaluated **per session**: one completed order must meet every criterion at once with its final values. The `SessionsCompleted` criterion counts how many orders meet them (one if it is absent). `Profile:<profile>` requires a specific fault profile.

Slugs: `first-production`, `machine-breakdown`, `predictive-maintenance`, `quality-control`, `improve-oee`, `mqtt-explorer`, `factory-optimization`.

## Progress

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/progress` | Academy, simulations, OEE, challenges, XP, badges and history |
| GET | `/api/dashboard` | Summary for the main dashboard |

## Lab

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/lab/overview` | Machines, recent events, metrics and MQTT topology |
| GET | `/api/lab/events?take=50` | The user's recent events |

## Ingestion

The endpoint is only enabled when `Simulation:IngestApiKey` is set; otherwise it answers `404`.

```http
POST /api/ingest/events
X-Ingest-Key: dev-ingest-key
Content-Type: application/json

{
  "eventId": "…",
  "machineCode": "mill-01",
  "sessionId": "…",
  "type": "production.cycle",
  "occurredAt": "2026-12-11T18:45:12Z",
  "data": { "count": 1, "scrapCount": 0, "cycleSeconds": 6.2 }
}
```

Responses: `202` accepted, `200` duplicate, `400` invalid, `401` wrong key. See [`mqtt.md`](mqtt.md) for the full contract.

## Instructors

Requires the `Instructor` (or `Admin`) role. An account gets that role when it signs up with an email listed in `Auth:InstructorEmails`, or through the seeded instructor account when `Demo:SeedInstructor` is `true`.

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/class/students` | One summary per student: lessons, assessments, orders, challenges, best final OEE and last activity |
| GET | `/api/class/students/{id}/progress` | A student's full progress (same format as `/api/progress`) |

## Rate limiting

`POST /api/auth/login` and `POST /api/auth/register` allow `RateLimiting:AuthPermitLimit` requests per minute per IP (10 by default); above that they answer `429`.

## SignalR

Hub: `/hubs/factory?access_token=<jwt>`

Each notification is sent **only to the user who owns the session** it belongs to; nobody receives another student's telemetry.

Server → client events:

| Event | Content |
| --- | --- |
| `MachineEvent` | Envelope with `eventId`, `machineCode`, `type`, `occurredAt`, `data` |
| `Production` | Counters after a cycle |
| `Telemetry` | RPM, temperature, vibration, load and counters |
| `Alarm` | Alarm raised or cleared |
| `Downtime` | Stop started or ended |
| `OeeUpdated` | New OEE evaluation |
| `SessionState` | Session/machine state |

## Health

```http
GET /health
→ 200 { "status": "ok", "utc": "2026-12-11T…" }
```
