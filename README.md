# SimuLab · Aprende simulando

Plataforma full-stack para aprender con simuladores. Su área principal es la **fabricación**: mecanizado CNC, programación, metrología, automatización e Industria 4.0, con tres máquinas CNC simuladas, OEE en tiempo real, un laboratorio IIoT sobre MQTT y retos evaluados con los resultados de producción. Incluye además un área de **biología** (genética, ecología y cinética enzimática) con simuladores en el navegador. (El código y los paquetes conservan el nombre técnico `CncAcademy`.)

> Demo lista para revisar: `docker compose up --build` y abre <http://localhost:8080>.
> Usuario demo: **demo@cnc-academy.dev** / **Demo1234!**

## Qué incluye

- **Academia**: 9 rutas agrupadas por área (fabricación y biología), 14 cursos (de principiante a avanzado) y 42 lecciones en Markdown con widgets interactivos: visor de G-code para fresadora y torno, calculadora de corte, 14 diagramas SVG y simuladores. Las lecciones incluyen 42 ejercicios numéricos con pista y solución y 7 ejercicios de G-code (corregir un programa o escribirlo a partir de un plano), y no se pueden completar sin resolverlos. Cada curso tiene un banco de al menos 15 preguntas (223 en total, 35 de ellas paramétricas, con números nuevos en cada intento). El servidor sortea 5 por intento y baraja las opciones, y las soluciones se muestran al aprobar o a partir del tercer intento.
- **Ejercicios de G-code corregidos en el servidor**: un intérprete en C#, gemelo del del visor y verificado con los mismos casos, ejecuta el programa del alumno y compara lo que corta con un programa de referencia que nunca llega al navegador. Cualquier forma correcta de escribirlo vale; borrar las líneas con aviso, no.
- **Exámenes finales**: las rutas con varios cursos (*Fundamentos CNC* y *Programación CNC*) tienen un examen de 12 preguntas, casi todas casos de taller, sorteadas de un banco de más de 25. Se desbloquea al aprobar todos los cursos de la ruta.
- **Planta virtual**: 3 máquinas (`mill-01`, `mill-02`, `lathe-01`) con controlador, ejes y ciclo ideal propios.
- **Simulación industrial**: lotes con objetivo de piezas, ventana planificada, **velocidad de corte y avance** (70–130 % de los nominales), velocidad de simulación (×1 a ×10) y perfiles de fallo. Un modelo de proceso basado en la ecuación de Taylor extendida enlaza esos parámetros con el ciclo real, el desgaste de la herramienta y la rugosidad, y la página de la máquina muestra el programa de la pieza con la S y la F resultantes. Cada herramienta dura distinto: el desgaste se ve en la vibración, la carga y la temperatura, aumenta el scrap y acaba rompiendo la herramienta si el operario no la cambia a tiempo.
- **OEE en vivo**: disponibilidad × rendimiento × calidad medidos sobre el tiempo que la orden ocupa la máquina, snapshots históricos y gráficas.
- **Tiempo real**: eventos, telemetría, alarmas, paradas y progreso por SignalR.
- **Laboratorio IIoT**: tópicos MQTT, contrato de eventos, monitor de tráfico y pipeline explicado.
- **PLC y lógica ladder**: simulador de un PLC con ciclo de scan real (marcha-paro con enclavamiento, temporizador TON, puerta), ejecución fase a fase y programas con fallos típicos para diagnosticar.
- **Retos**: 7 desafíos evaluados sobre órdenes individuales (no sobre el histórico acumulado), con XP, insignias e historial.
- **Progreso**: lecciones, cursos, evaluaciones, sesiones, OEE, retos e insignias en una vista.

## Stack

| Capa | Tecnología |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 7, TanStack Query, Recharts, SignalR |
| API | ASP.NET Core 10, JWT, SignalR, Scalar/OpenAPI |
| Dominio e infraestructura | .NET 10, EF Core 10, Npgsql, BCrypt, MQTTnet |
| Datos | PostgreSQL 16 |
| Simulador | Python 3.12, paho-mqtt |
| Mensajería | Eclipse Mosquitto 2 |
| Orquestación | Docker Compose + Nginx |

## Arquitectura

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
│ 3 CNC machines     │ ◀── cnc/+/commands ─── │ (o EmbeddedGateway)  │
└────────────────────┘                       └──────────────────────┘
```

La API soporta dos modos de simulación intercambiables tras `ISimulationGateway`:

- **Embedded** (por defecto en local): motor en proceso, no requiere broker ni Python.
- **MQTT** (Docker Compose): el simulador Python publica eventos en Mosquitto y la API los ingiere.

Más detalle en [`docs/architecture.md`](docs/architecture.md) y [`docs/mqtt.md`](docs/mqtt.md).

## Arranque rápido con Docker

Requisitos: Docker Desktop con Docker Compose v2.

```bash
docker compose up --build
```

Servicios:

| Servicio | URL |
| --- | --- |
| Aplicación web | <http://localhost:8080> |
| API | <http://localhost:5080> |
| Documentación Scalar | <http://localhost:5080/docs> |
| Health check | <http://localhost:5080/health> |
| PostgreSQL | `127.0.0.1:5432` (solo local) · base `cnc_academy` · usuario `cnc` · contraseña `cnc_academy_dev` |
| Mosquitto | `127.0.0.1:1883` (solo local, con autenticación; cuenta de solo lectura `lab` / `lab`) |

La primera ejecución aplica migraciones y siembra la academia, las máquinas, los retos, la cuenta demo de alumno (`demo@cnc-academy.dev` / `Demo1234!`) y una de profesora (`profesor@cnc-academy.dev` / `Profe1234!`).

El contenido de la academia está en [`content/`](content/README.md): se edita sin tocar el código y basta con `docker compose restart api`.

Variables opcionales (copia `.env.example` a `.env`):

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `JWT_SIGNING_KEY` | clave de demo | Firma de tokens; usa ≥32 caracteres en producción |
| `INGEST_API_KEY` | `dev-ingest-key` | Cabecera `X-Ingest-Key` del endpoint de ingesta HTTP |
| `MQTT_API_PASSWORD` / `MQTT_SIMULATOR_PASSWORD` | valores de desarrollo | Cuentas del broker para la API y el simulador |
| `MQTT_LAB_PASSWORD` | `lab` | Cuenta de solo lectura para `mosquitto_sub` en el laboratorio |

Para parar y borrar datos:

```bash
docker compose down -v
```

## Desarrollo local

### 1. Base de datos

```bash
docker run --name cnc-postgres -d \
  -e POSTGRES_DB=cnc_academy \
  -e POSTGRES_USER=cnc \
  -e POSTGRES_PASSWORD=cnc_academy_dev \
  -p 5432:5432 postgres:16-alpine
```

### 2. API

```bash
dotnet run --project backend/src/CncAcademy.Api
```

- API: <http://localhost:5080>
- Scalar: <http://localhost:5080/docs>
- Modo por defecto: `Embedded` (la simulación corre dentro de la API).

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Abre <http://localhost:5173>. Vite redirige `/api` y `/hubs` a `http://localhost:5080`.

### 4. Simulador Python (opcional)

Solo necesario si quieres usar el broker MQTT en lugar del modo embedded.

```bash
docker run --name cnc-mosquitto -d -p 1883:1883 \
  -v "$PWD/infra/mosquitto/mosquitto.conf:/mosquitto/config/mosquitto.conf:ro" \
  eclipse-mosquitto:2

cd simulator
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt

# Arranca el simulador contra Mosquitto
python -m cnc_simulator
```

Después arranca la API con el modo MQTT:

```powershell
$env:Simulation__Mode="Mqtt"
$env:Mqtt__Host="localhost"
dotnet run --project backend/src/CncAcademy.Api
```

```bash
# macOS/Linux
Simulation__Mode=Mqtt Mqtt__Host=localhost dotnet run --project backend/src/CncAcademy.Api
```

## Configuración relevante

`backend/src/CncAcademy.Api/appsettings.json`:

| Clave | Descripción |
| --- | --- |
| `ConnectionStrings:Default` | Conexión PostgreSQL |
| `Jwt:SigningKey` | Clave de firma (mínimo 32 caracteres) |
| `Jwt:ExpiryMinutes` | Duración del token |
| `Simulation:Mode` | `Embedded` o `Mqtt` |
| `Simulation:IngestApiKey` | Clave del endpoint HTTP de ingesta |
| `Mqtt:Host` / `Mqtt:Port` | Broker MQTT |
| `Cors:AllowedOrigins` | Orígenes permitidos |

## Contrato MQTT resumido

- Eventos: `cnc/{machineCode}/events`
- Comandos: `cnc/{machineCode}/commands`
- QoS 1, envelope camelCase con `eventId`, `machineCode`, `sessionId`, `type`, `occurredAt` y `data`.
- Tipos: `session.started`, `state.changed`, `production.cycle`, `alarm.raised`, `alarm.cleared`, `downtime.started`, `downtime.ended`, `telemetry`, `session.completed`, `fault.injected`.

Ejemplo:

```bash
mosquitto_sub -h localhost -t 'cnc/+/events' -v
```

Detalle completo en [`docs/mqtt.md`](docs/mqtt.md).

## Endpoints principales

Todas las rutas salvo autenticación e ingesta requieren `Authorization: Bearer <token>`.

| Grupo | Rutas |
| --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Academia | `GET /api/learning/paths`, `/paths/{slug}`, `/courses/{slug}`, `/lessons/{id}`, `POST /lessons/{id}/complete`, `GET /assessments/{id}`, `POST /assessments/{id}/submit` |
| Máquinas | `GET /api/machines`, `/{id}`, `/{id}/oee`, `/{id}/oee/history`, `/{id}/events`, `/{id}/alarms`, `/{id}/active-session`, `POST /{id}/sessions`, `POST /{id}/reset` |
| Simulaciones | `GET /api/simulations`, `/{id}`, `POST /{id}/commands`, `/{id}/events` |
| Retos | `GET /api/challenges`, `/metrics`, `/attempts`, `POST /{slug}/submit` |
| Progreso | `GET /api/progress`, `GET /api/dashboard` |
| Laboratorio | `GET /api/lab/overview` |
| Ingesta | `POST /api/ingest/events` con `X-Ingest-Key` |
| Tiempo real | SignalR `/hubs/factory` |

Contrato detallado en [`docs/api.md`](docs/api.md) o en Scalar: <http://localhost:5080/docs>.

## Pruebas

```bash
# Backend: 68 tests (integración, dominio, simulador embebido, intérprete de G-code y reglas de contenido)
dotnet test backend/CncAcademy.slnx

# Simulador: 21 tests del motor de simulación
cd simulator
pip install -r requirements-dev.txt
python -m pytest tests -q

# Frontend: 36 tests (Vitest), type-check + build de producción y lint
cd frontend
npm test
npm run build
npm run lint
```

## Estructura del repositorio

```text
backend/
  src/CncAcademy.Domain/          Entidades, reglas de negocio, OEE y retos
  src/CncAcademy.Infrastructure/  EF Core, servicios, semillas, simulación, MQTT
  src/CncAcademy.Api/             Controllers, DTOs, JWT, SignalR, OpenAPI
  tests/CncAcademy.Tests/         Tests de integración de la API
simulator/
  cnc_simulator/                  Motor de simulación CNC y runner MQTT
  tests/                          Tests del simulador
frontend/
  src/api/                        Cliente tipado + React Query
  src/auth/                       Sesión JWT y guards
  src/realtime/                   Conexión SignalR
  src/components/                 Sistema de UI y gráficas
  src/pages/                      Vistas de la aplicación
content/                          Lecciones, bancos de preguntas y retos (Markdown + JSON)
infra/mosquitto/                  Broker: configuración, ACL y generación de contraseñas
docs/                             Arquitectura, MQTT y API
docker-compose.yml                Stack completo
```

## Decisiones de diseño destacadas

- **Idempotencia**: `eventId` único en `machine_events`; los duplicados no incrementan producción.
- **Una máquina virtual por alumno**: una sesión activa por usuario y máquina, así que toda una clase puede practicar a la vez; cada alumno solo ve y recibe en tiempo real lo suyo.
- **Contenido fuera del código**: `content/` se carga al arrancar y se sincroniza sin tocar el progreso.
- **Ejercicios corregidos en el servidor**: las respuestas y los programas de referencia no llegan al navegador y la lección no se completa sin resolverlos.
- **Un intérprete de G-code en dos lenguajes**: `gcode.ts` dibuja en el visor y `GcodeInterpreter.cs` corrige en el servidor; `frontend/src/lib/gcode-fixtures.json` hace que las dos pruebas comprueben los mismos casos.
- **Dos gateways de simulación**: embedded para demo local y MQTT para la arquitectura industrial.
- **OEE calculado en el dominio**: ratios 0–1 internamente, porcentajes solo en los DTO.
- **Migraciones automáticas** al arrancar sobre PostgreSQL; `EnsureCreated` para proveedores de test.
- **Modelo de proceso compartido**: `CuttingProcess` (.NET) y `process.py` (Python) usan las mismas constantes, así que el modo embedded y el MQTT se comportan igual.
- **Contenido en español**, con el contraste del texto secundario por encima de WCAG AA y 12 px como tamaño mínimo.

## Notas de seguridad

Este proyecto es una demo educativa. La clave JWT, las contraseñas de PostgreSQL y del broker y la clave de ingesta incluidas son valores de desarrollo: cámbialas mediante variables de entorno antes de desplegar.

Medidas incluidas: broker MQTT con autenticación y ACL por tema, PostgreSQL y Mosquitto publicados solo en `127.0.0.1`, límite de intentos en login y registro, notificaciones en tiempo real solo para el dueño de cada sesión y ejercicios corregidos en el servidor. Pendiente para un despliegue público: TLS en el broker y en la web, y tokens de corta duración con renovación (hoy el JWT dura 12 h y se guarda en `localStorage`).
