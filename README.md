# SimuLab · Learn by simulating

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

A full-stack platform for learning with simulators. Its main area is **manufacturing**: CNC machining, programming, metrology, automation and Industry 4.0, with three simulated CNC machines, real-time OEE, an IIoT lab over MQTT and challenges graded on production results. It also has a **biology** area (genetics, ecology and enzyme kinetics) with in-browser simulators.

> Ready to review: `docker compose up --build`, open <http://localhost:8080> and click **Try the demo**: it opens a private account with sample progress, batches and challenges.
>
> Deploying it for free (Neon + Render + Vercel): see [`docs/deployment.md`](docs/deployment.md).

![Machine control screen: live batch, tool condition and alarms](docs/screenshots/machine-operator.png)

## Screenshots

| | |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Supervisor view: OEE and loss Pareto](docs/screenshots/machine-supervisor.png) |
| **Dashboard**: next lesson, live batch, next challenge and recent activity | **Supervisor view**: live OEE broken into its three factors, and stopped time by reason |
| ![Engineer view: telemetry and the running part program](docs/screenshots/machine-engineer.png) | ![IIoT lab: event pipeline and raw MQTT messages](docs/screenshots/lab.png) |
| **Engineer view**: spindle telemetry against the ISO 10816 zones and the part program with the chosen S and F | **IIoT lab**: follow each event from the simulator through the broker to the screen, with the exact JSON |
| ![Lesson with exercises and the G-code viewer](docs/screenshots/lesson-gcode.png) | ![PLC ladder logic simulator](docs/screenshots/plc-ladder.png) |
| **Lessons**: server-graded exercises and an interactive G-code viewer | **PLC simulator**: a real scan cycle, a latched start-stop circuit and faulty programs to diagnose |
| ![Learning paths](docs/screenshots/academy.png) | ![Plant challenges](docs/screenshots/challenges.png) |
| **Academy**: 9 paths, 14 courses and 42 lessons | **Challenges**: graded against your completed production orders |

## What's included

- **Academy**: 9 paths grouped by area (manufacturing and biology), 14 courses (beginner to advanced) and 42 Markdown lessons with interactive widgets: a G-code viewer for mill and lathe, a cutting calculator, 14 SVG diagrams and simulators. The lessons include 42 numeric exercises with hints and solutions and 7 G-code exercises (fix a program or write one from a drawing), and they cannot be completed until these are solved. Each course has a bank of at least 15 questions (223 in total, 35 of them parametric, with new numbers on every attempt). The server draws 5 per attempt and shuffles the options, and solutions are shown once you pass or from the third attempt.
- **G-code exercises graded on the server**: a C# interpreter, twin of the viewer's and checked against the same cases, runs the learner's program and compares what it cuts with a reference program that never reaches the browser. Any correct way of writing it is accepted; deleting the lines with warnings is not.
- **Final exams**: the paths with several courses (*CNC fundamentals* and *CNC programming*) have a 12-question exam, mostly shop-floor cases, drawn from a bank of more than 25. It unlocks once every course in the path is passed.
- **Virtual plant**: 3 machines (`mill-01`, `mill-02`, `lathe-01`), each with its own control, axes and ideal cycle. Every learner works on a private instance of each machine.
- **Industrial simulation**: batches with a target number of parts, a planned window, **cutting speed and feed** (70–130 % of nominal), simulation speed (×1 to ×10) and fault profiles. A process model based on the extended Taylor equation links those parameters to the real cycle, tool wear and roughness, and the machine screen shows the part program with the resulting S and F. Each tool lasts a different time: wear shows up in vibration, load and temperature, increases scrap and eventually breaks the tool if the operator does not change it in time.
- **Live OEE**: availability × performance × quality measured over the time the order occupies the machine, historical snapshots and charts. Operators classify each stop, which feeds a loss Pareto.
- **Real time**: events, telemetry, alarms, stops and progress over SignalR.
- **IIoT lab**: MQTT topics, the event contract, a traffic monitor and the pipeline explained.
- **PLC and ladder logic**: a PLC simulator with a real scan cycle (latched start-stop, TON timer, door), phase-by-phase execution and programs with typical faults to diagnose.
- **Challenges**: 7 challenges graded on individual orders (not on accumulated history), with XP, badges and history.
- **Progress and class view**: lessons, courses, assessments, sessions, OEE, challenges and badges in one view; instructors get a read-only view of each student.
- **Guided tours** over the real screens explain what each area shows and why it exists in a plant.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 7, TanStack Query, Recharts, SignalR |
| API | ASP.NET Core 10, JWT, SignalR, Scalar/OpenAPI |
| Domain and infrastructure | .NET 10, EF Core 10, Npgsql, BCrypt, MQTTnet |
| Data | PostgreSQL 16 |
| Simulator | Python 3.12, paho-mqtt |
| Messaging | Eclipse Mosquitto 2 |
| Orchestration | Docker Compose + Nginx |
| CI | GitHub Actions |

## Architecture

```text
┌────────────────────┐        REST /api        ┌──────────────────────┐
│  React SPA (Nginx) │ ──────────────────────▶ │  ASP.NET Core API    │
│  SignalR client    │ ◀──── /hubs/factory ─── │  Controllers + Hub   │
└────────────────────┘                         └──────────┬───────────┘
                                                         │ EF Core
                                                         ▼
                                              ┌──────────────────────┐
                                              │     PostgreSQL 16    │
                                              └──────────────────────┘
                                                         ▲
                                     IEventIngestionService
                                                         │
┌────────────────────┐   MQTT cnc/+/events   ┌──────────┴───────────┐
│ Python simulator   │ ────────────────────▶ │ MqttSimulationGateway│
│ 3 CNC machines     │ ◀── cnc/+/commands ─── │ (or EmbeddedGateway) │
└────────────────────┘                       └──────────────────────┘
```

The API supports two interchangeable simulation modes behind `ISimulationGateway`:

- **Embedded** (default locally): an in-process engine; no broker or Python needed.
- **MQTT** (Docker Compose): the Python simulator publishes events to Mosquitto and the API ingests them.

More detail in [`docs/architecture.md`](docs/architecture.md) and [`docs/mqtt.md`](docs/mqtt.md).

## Quick start with Docker

Requirements: Docker Desktop with Docker Compose v2.

```bash
docker compose up --build
```

Services:

| Service | URL |
| --- | --- |
| Web app | <http://localhost:8080> |
| API | <http://localhost:5080> |
| Scalar docs | <http://localhost:5080/docs> |
| Health check | <http://localhost:5080/health> |
| PostgreSQL | `127.0.0.1:5432` (local only) · database `simulab` · user `simulab` · password `simulab_dev` |
| Mosquitto | `127.0.0.1:1883` (local only, authenticated; read-only `lab` / `lab` account) |

The first run applies the migrations and seeds the academy, the machines and the challenges. **Try the demo** on the sign-in page creates a temporary guest account per visitor, with sample activity, which is deleted after 24 hours. An instructor account for the class view can be seeded with `Demo__SeedInstructor=true`.

The academy content lives in [`content/`](content/README.md): it can be edited without touching the code, and `docker compose restart api` is enough to reload it.

Optional variables (copy `.env.example` to `.env`):

| Variable | Default | Use |
| --- | --- | --- |
| `JWT_SIGNING_KEY` | demo key | Token signing; use ≥32 characters in production |
| `INGEST_API_KEY` | `dev-ingest-key` | `X-Ingest-Key` header of the HTTP ingestion endpoint |
| `MQTT_API_PASSWORD` / `MQTT_SIMULATOR_PASSWORD` | development values | Broker accounts for the API and the simulator |
| `MQTT_LAB_PASSWORD` | `lab` | Read-only account for `mosquitto_sub` in the lab |

To stop and delete the data:

```bash
docker compose down -v
```

## Local development

### 1. Database

```bash
docker run --name simulab-postgres -d \
  -e POSTGRES_DB=simulab \
  -e POSTGRES_USER=simulab \
  -e POSTGRES_PASSWORD=simulab_dev \
  -p 5432:5432 postgres:16-alpine
```

### 2. API

```bash
dotnet run --project backend/src/SimuLab.Api
```

- API: <http://localhost:5080>
- Scalar: <http://localhost:5080/docs>
- Default mode: `Embedded` (the simulation runs inside the API).

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. Vite proxies `/api` and `/hubs` to `http://localhost:5080`.

### 4. Python simulator (optional)

Only needed if you want to use the MQTT broker instead of embedded mode.

```bash
docker run --name simulab-mosquitto -d -p 1883:1883 \
  -v "$PWD/infra/mosquitto/mosquitto.conf:/mosquitto/config/mosquitto.conf:ro" \
  eclipse-mosquitto:2

cd simulator
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt

# Start the simulator against Mosquitto
python -m cnc_simulator
```

Then start the API in MQTT mode:

```powershell
$env:Simulation__Mode="Mqtt"
$env:Mqtt__Host="localhost"
dotnet run --project backend/src/SimuLab.Api
```

```bash
# macOS/Linux
Simulation__Mode=Mqtt Mqtt__Host=localhost dotnet run --project backend/src/SimuLab.Api
```

## Relevant configuration

`backend/src/SimuLab.Api/appsettings.json`:

| Key | Description |
| --- | --- |
| `ConnectionStrings:Default` | PostgreSQL connection |
| `Jwt:SigningKey` | Signing key (at least 32 characters) |
| `Jwt:ExpiryMinutes` | Token lifetime |
| `Simulation:Mode` | `Embedded` or `Mqtt` |
| `Simulation:IngestApiKey` | Key for the HTTP ingestion endpoint |
| `Mqtt:Host` / `Mqtt:Port` | MQTT broker |
| `Cors:AllowedOrigins` | Allowed origins |

## MQTT contract in brief

- Events: `cnc/{machineCode}/events`
- Commands: `cnc/{machineCode}/commands`
- QoS 1, camelCase envelope with `eventId`, `machineCode`, `sessionId`, `type`, `occurredAt` and `data`.
- Types: `session.started`, `state.changed`, `production.cycle`, `alarm.raised`, `alarm.cleared`, `downtime.started`, `downtime.ended`, `telemetry`, `session.completed`, `fault.injected`.

Example:

```bash
mosquitto_sub -h localhost -u lab -P lab -t 'cnc/+/events' -v
```

Full detail in [`docs/mqtt.md`](docs/mqtt.md).

## Main endpoints

Every route except authentication and ingestion requires `Authorization: Bearer <token>`.

| Group | Routes |
| --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/demo`, `GET /api/auth/me`, `DELETE /api/auth/me` |
| Academy | `GET /api/learning/paths`, `/paths/{slug}`, `/courses/{slug}`, `/lessons/{id}`, `POST /lessons/{id}/complete`, `GET /assessments/{id}`, `POST /assessments/{id}/submit` |
| Machines | `GET /api/machines`, `/{id}`, `/{id}/oee`, `/{id}/oee/history`, `/{id}/events`, `/{id}/alarms`, `/{id}/downtimes`, `/{id}/active-session`, `POST /{id}/sessions`, `POST /{id}/reset` |
| Simulations | `GET /api/simulations`, `/{id}`, `POST /{id}/commands`, `/{id}/events` |
| Challenges | `GET /api/challenges`, `/metrics`, `/attempts`, `POST /{slug}/submit` |
| Progress | `GET /api/progress`, `GET /api/dashboard` |
| Class | `GET /api/class/students`, `/students/{id}/progress` |
| Lab | `GET /api/lab/overview` |
| Ingestion | `POST /api/ingest/events` with `X-Ingest-Key` |
| Real time | SignalR `/hubs/factory` |

Detailed contract in [`docs/api.md`](docs/api.md) or in Scalar: <http://localhost:5080/docs>.

## Tests

```bash
# Backend: 76 tests (integration, domain, accounts, embedded simulator, G-code interpreter and content rules)
dotnet test backend/SimuLab.slnx

# Simulator: 21 tests of the simulation engine
cd simulator
pip install -r requirements-dev.txt
python -m pytest tests -q

# Frontend: 36 tests (Vitest), type-check + production build and lint
cd frontend
npm test
npm run build
npm run lint
```

GitHub Actions runs all three suites, the frontend build and lint, and a Docker Compose image build on every push and pull request ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

## Repository layout

```text
backend/
  src/SimuLab.Domain/          Entities, business rules, OEE and challenges
  src/SimuLab.Infrastructure/  EF Core, services, seeders, simulation, MQTT
  src/SimuLab.Api/             Controllers, DTOs, JWT, SignalR, OpenAPI
  tests/SimuLab.Tests/         Integration, domain and content tests
simulator/
  cnc_simulator/               CNC simulation engine and MQTT runner
  tests/                       Simulator tests
frontend/
  src/api/                     Typed client + React Query
  src/auth/                    JWT session and guards
  src/realtime/                SignalR connection
  src/components/              UI kit, charts and lesson widgets
  src/simulators/              In-browser simulators
  src/pages/                   Application screens
content/                       Lessons, question banks and challenges (Markdown + JSON)
infra/mosquitto/               Broker: configuration, ACL and password generation
docs/                          Architecture, MQTT, API and screenshots
docker-compose.yml             Full stack
```

## Notable design decisions

- **Idempotency**: a unique `eventId` in `machine_events`; duplicates never add production.
- **One virtual machine per learner**: one active session per user and machine, so a whole class can practise at once; each learner only sees, and receives in real time, their own data.
- **Content outside the code**: `content/` is loaded at start-up and synced without touching progress.
- **Exercises graded on the server**: answers and reference programs never reach the browser, and a lesson cannot be completed without solving them.
- **One G-code interpreter in two languages**: `gcode.ts` draws in the viewer and `GcodeInterpreter.cs` grades on the server; `frontend/src/lib/gcode-fixtures.json` makes both test suites check the same cases.
- **Two simulation gateways**: embedded for local demos and MQTT for the industrial architecture.
- **OEE calculated in the domain**: 0–1 ratios internally, percentages only in the DTOs.
- **Automatic migrations** at start-up on PostgreSQL; `EnsureCreated` for test providers.
- **Shared process model**: `CuttingProcess` (.NET) and `process.py` (Python) use the same constants, and a test reads the C# file to keep them in sync, so embedded and MQTT modes behave the same.
- **Accessible dark UI**, with secondary text contrast above WCAG AA and 12 px as the minimum size.

## Security notes

Secrets are not part of the base configuration: without a connection string and a JWT signing key the API refuses to start. The values in `appsettings.Development.json` and `docker-compose.yml` are for local use only; the free deployment generates its own (see [`docs/deployment.md`](docs/deployment.md)).

Included measures: per-visitor guest demo accounts (no shared credentials), account deletion, rate limiting on sign-in, sign-up and demo creation that sees the real client IP behind a proxy, security headers (CSP, `X-Frame-Options`, `nosniff`), an MQTT broker with authentication and per-topic ACLs, PostgreSQL, Mosquitto and the API published only on `127.0.0.1` in Compose, an HTTP ingestion endpoint that is off unless a key is configured, real-time notifications only for the owner of each session, and server-side exercise grading. Known trade-off: the JWT lasts 12 h and is stored in `localStorage` (no refresh tokens).
