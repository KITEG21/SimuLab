# API REST

Documentación interactiva completa: <http://localhost:5080/docs> (Scalar, generado desde OpenAPI en `/openapi/v1.json`).

## Autenticación

```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "operador@example.com",
  "displayName": "Operador",
  "password": "Test1234!"
}
```

Respuesta `201`:

```json
{
  "userId": "…",
  "email": "operador@example.com",
  "displayName": "Operador",
  "role": "Student",
  "token": "eyJ…",
  "expiresAt": "2026-12-12T06:00:00Z"
}
```

```http
POST /api/auth/login
{ "email": "demo@cnc-academy.dev", "password": "Demo1234!" }
```

El resto de endpoints requieren:

```http
Authorization: Bearer <token>
```

`GET /api/auth/me` devuelve el perfil del token.

### Errores

Los errores de dominio se traducen a un JSON uniforme:

```json
{
  "status": 400,
  "message": "Descripción del error",
  "traceId": "0HN…"
}
```

Códigos: `400` dominio/validación, `401` no autenticado o clave de ingesta inválida, `403` prohibido, `404` no encontrado, `409` conflicto (por ejemplo, sesión activa), `500` error interno.

## Academia

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/learning/paths` | Rutas con progreso del usuario |
| GET | `/api/learning/paths/{slug}` | Detalle de ruta con cursos |
| GET | `/api/learning/courses/{slug}` | Curso, lecciones y evaluación |
| GET | `/api/learning/lessons/{id}` | Lección con Markdown, ruta y curso |
| POST | `/api/learning/lessons/{id}/tasks/{taskKey}/check` | Corrige un ejercicio; body `{ "answer": "3979" }`, o el programa completo para un objetivo de G-code. Si un programa no vale, `feedback` explica por qué (aviso pendiente, corte que falta o que sobra) |
| POST | `/api/learning/lessons/{id}/complete` | Marca completada; body `{ "timeSpentSeconds": 120 }`. `400` si quedan ejercicios sin resolver |
| GET | `/api/learning/assessments/{id}` | Evaluación con preguntas y opciones |
| POST | `/api/learning/assessments/{id}/submit` | Body `{ "attemptToken": "…", "answers": [{ "questionId": "…", "selectedIndex": 2 }, …] }`; devuelve la nota |

`GET /api/learning/assessments/{id}` devuelve un sorteo nuevo en cada llamada, identificado por `attemptToken`: 5 preguntas del banco en las evaluaciones de curso (12 en los exámenes finales de ruta, `isFinalExam`) (`questionBankSize`, al menos 15), con las opciones **ya barajadas por el servidor**. Las preguntas paramétricas se generan con números distintos en cada sorteo. No se guarda nada: al corregir, el servidor reconstruye el mismo sorteo a partir del token y rechaza (`400`) respuestas a preguntas que no son de ese sorteo. `selectedIndex` y `correctIndex` se refieren al orden mostrado. Las soluciones solo se devuelven si el intento aprueba, si ya hubo un aprobado o a partir del tercer intento (`solutionsRevealed`, `revealAfterAttempts`); hasta entonces llegan a `null`.

La lección se devuelve **sin respuestas ni soluciones**: cada bloque de ejercicio lleva una clave (`id: t1`), y la lección incluye `taskKeys` y `solvedTasks`. La corrección devuelve `{ correct, attempts, solution, pendingTasks }`; `solution` solo llega cuando la respuesta es correcta o tras dos intentos fallidos.

Slugs sembrados: `cnc-fundamentals`, `cnc-programming`, `industrial-automation`, `industry-4-0`, y cursos como `introduccion-al-cnc`, `herramientas-y-parametros`, `gcode-esencial`, `del-plano-a-la-maquina`, `automatizacion-y-control`, `fabrica-conectada`.

## Máquinas y sesiones

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/machines` | Catálogo tal como lo ve el usuario: estado, sesión activa, OEE vivo y alarmas de **su** instancia de cada máquina |
| GET | `/api/machines/{id}` | Detalle de máquina |
| GET | `/api/machines/{id}/oee` | OEE actual de la sesión activa (o último cierre) |
| GET | `/api/machines/{id}/oee/history?from=` | Snapshots históricos |
| GET | `/api/machines/{id}/events?take=50` | Feed de eventos |
| GET | `/api/machines/{id}/alarms?take=50` | Alarmas |
| GET | `/api/machines/{id}/active-session` | `200` con sesión o `204` |
| POST | `/api/machines/{id}/sessions` | Inicia lote |
| POST | `/api/machines/{id}/reset` | Cierra sesión y limpia alarmas |

Inicio de lote:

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

- `cuttingSpeedPct` y `feedPct` (opcionales, 70–130, por defecto 100): velocidad de corte y avance como porcentaje de los nominales del catálogo. Fijan el ciclo real (el ciclo ideal de la máquina corresponde a los dos al 130 %), el desgaste por pieza (∝ Vc³·f, Taylor extendido) y la rugosidad (∝ f²; al 130 % de avance aparecen rechazos).
- `simulationSpeed` (opcional, 1, 2, 5 o 10): segundos simulados por segundo real. El OEE se mide en tiempo simulado, así que el resultado no depende de la aceleración.

`POST /api/machines/{id}/sessions` devuelve `201` con la sesión. Si la máquina ya tiene una sesión activa, devuelve `409`.

## Simulaciones

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/simulations?take=20` | Sesiones del usuario |
| GET | `/api/simulations/{id}` | Sesión + OEE |
| POST | `/api/simulations/{id}/commands` | `{ "command": "pause" \| "resume" \| "stop" \| "reset" \| "tool-change" }`. `tool-change` solo se acepta con la sesión en marcha y sin parada en curso |
| GET | `/api/simulations/{id}/events?take=100` | Eventos de la sesión |

## Retos

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/challenges` | Catálogo con criterios, estado y mejores puntuaciones |
| GET | `/api/challenges/metrics` | Métricas agregadas del usuario |
| GET | `/api/challenges/attempts` | Intentos |
| POST | `/api/challenges/{slug}/submit` | Evalúa las sesiones completadas del usuario y registra el intento |

Cada reto se evalúa **por sesión**: una orden completada debe cumplir todos los criterios a la vez con sus valores finales. El criterio `SessionsCompleted` cuenta cuántas órdenes los cumplen (una si no aparece). `Profile:<perfil>` exige un perfil de fallo concreto.

Slugs: `first-production`, `machine-breakdown`, `predictive-maintenance`, `quality-control`, `improve-oee`, `mqtt-explorer`, `factory-optimization`.

## Progreso

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/progress` | Academia, simulaciones, OEE, retos, XP, insignias e historial |
| GET | `/api/dashboard` | Resumen para el panel principal |

## Laboratorio

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/lab/overview` | Máquinas, eventos recientes, métricas y topología MQTT |
| GET | `/api/lab/events?take=50` | Eventos recientes del usuario |

## Ingesta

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

Respuestas: `202` aceptado, `200` duplicado, `400` inválido, `401` clave incorrecta. Ver [`mqtt.md`](mqtt.md) para el contrato completo.

## Profesorado

Requiere el rol `Instructor` (o `Admin`). Una cuenta recibe ese rol al registrarse con un correo listado en `Auth:InstructorEmails`; la semilla crea `profesor@cnc-academy.dev` / `Profe1234!`.

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/class/students` | Un resumen por alumno: lecciones, evaluaciones, órdenes, retos, mejor OEE final y última actividad |
| GET | `/api/class/students/{id}/progress` | Progreso completo de un alumno (mismo formato que `/api/progress`) |

## Límite de peticiones

`POST /api/auth/login` y `POST /api/auth/register` admiten `RateLimiting:AuthPermitLimit` peticiones por minuto y por IP (10 por defecto); por encima responden `429`.

## SignalR

Hub: `/hubs/factory?access_token=<jwt>`

Cada notificación se envía **solo al usuario dueño de la sesión** a la que pertenece; nadie recibe la telemetría de otro alumno.

Eventos servidor → cliente:

| Evento | Contenido |
| --- | --- |
| `MachineEvent` | Envelope con `eventId`, `machineCode`, `type`, `occurredAt`, `data` |
| `Production` | Contadores tras un ciclo |
| `Telemetry` | RPM, temperatura, vibración, carga y contadores |
| `Alarm` | Alarma creada o cerrada |
| `Downtime` | Parada iniciada o finalizada |
| `OeeUpdated` | Nueva evaluación de OEE |
| `SessionState` | Estado de sesión/máquina |

## Health

```http
GET /health
→ 200 { "status": "ok", "utc": "2026-12-11T…" }
```

### Exámenes finales de ruta

`GET /api/learning/paths/{slug}` incluye `finalExam` (o `null`) con su `id`, el tamaño del banco, las preguntas por intento, la nota mínima, `locked`, `pendingCourses` (títulos de los cursos cuya evaluación falta aprobar), `passed` y `bestScore`. El examen se pide y se envía con los mismos endpoints que una evaluación de curso. Mientras está bloqueado, `GET /api/learning/assessments/{id}` devuelve `locked: true`, `pendingCourses` y ninguna pregunta, y el envío responde `400`. En los exámenes, `courseId` y `courseSlug` son `null`; `pathSlug` y `pathTitle` identifican la ruta.
