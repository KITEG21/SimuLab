# Arquitectura

## Vista general

La solución separa el dominio educativo-industrial de la infraestructura y de la API HTTP, manteniendo la simulación detrás de una interfaz para poder ejecutarla en proceso o sobre MQTT.

```text
CncAcademy.Domain
  ├─ Learning: LearningPath, Course, Lesson, LessonProgress, Assessment...
  ├─ Machines: Machine, SimulationSession, MachineEvent, Alarm, Downtime...
  ├─ Oee: OeeCalculator
  ├─ Challenges: Challenge, ChallengeAttempt, ChallengeEvaluator
  └─ Users: User, UserRoles

CncAcademy.Infrastructure
  ├─ Persistence: AppDbContext, configuraciones EF, semillas y migraciones
  ├─ Auth: BCrypt + JWT
  ├─ Services: Auth, Academy, Simulation, Oee, Challenge, Progress
  ├─ Simulation: EmbeddedSimulationGateway / MqttSimulationGateway
  ├─ Ingestion: EventIngestionService
  └─ Hosted: OeeMonitorService, SessionWatchdogService

CncAcademy.Api
  ├─ Controllers REST
  ├─ SignalR FactoryHub + SignalRRealtimePublisher
  ├─ DTOs + mapping
  └─ JWT, CORS, ProblemDetails, Scalar/OpenAPI

CncAcademy.Tests
  └─ Tests de integración con WebApplicationFactory + InMemory
```

Dependencias: `Api → Infrastructure → Domain`. El dominio no conoce EF Core, HTTP ni MQTT.

## Flujo de una simulación

1. El operador configura `targetCount`, `plannedMinutes` y `faultProfile` en el frontend.
2. `POST /api/machines/{id}/sessions` crea una `SimulationSession` y valida que la máquina no tenga otra activa.
3. `ISimulationGateway.PublishCommandAsync` envía `start`:
   - **Embedded**: el motor C# crea un simulador en memoria.
   - **MQTT**: se publica en `cnc/{code}/commands` y el simulador Python lo consume.
4. El simulador emite eventos (`session.started`, `production.cycle`, `telemetry`, alarmas, paradas...).
5. `EventIngestionService` valida, deduplica por `eventId`, aplica el evento al agregado, persiste y publica por SignalR.
6. `OeeMonitorService` genera snapshots periódicos; `SessionWatchdogService` cierra sesiones inactivas.
7. Al completarse el objetivo o detenerse la sesión se guarda un snapshot final y se libera la máquina.

## Modelo de datos

| Tabla | Propósito |
| --- | --- |
| `users` | Operadores y roles (`Student`, `Instructor`, `Admin`) |
| `learning_paths`, `courses`, `lessons` | Contenido académico jerárquico |
| `lesson_progresses` | Estado, tiempo y fecha de finalización por usuario/lección |
| `assessments`, `assessment_questions`, `assessment_attempts` | Evaluaciones, opciones y corrección |
| `machines` | Catálogo físico-virtual con estado operativo |
| `simulation_sessions` | Órdenes de producción con contadores y paradas |
| `machine_events` | Auditoría append-only de eventos del simulador |
| `production_records` | Lotes de piezas buenas/scrap |
| `downtime_records` | Paradas planificadas y no planificadas |
| `alarms` | Alarmas con severidad y ciclo de vida |
| `oee_snapshots` | Histórico de disponibilidad, rendimiento, calidad y OEE |
| `challenges`, `challenge_attempts` | Retos, criterios y evaluaciones |

Índices y restricciones relevantes:

- `machine_events.event_id` es único → idempotencia de ingesta.
- `simulation_sessions.active_machine_id` es único cuando no es nulo → una sola sesión activa por máquina.
- Índices por `machine_id + occurred_at` para consultas de histórico y feed.
- Enums persistidos como texto; payloads JSON como `jsonb`.

## Reglas de negocio

### Sesión

- Solo puede existir una sesión activa por máquina.
- `Pause`/`Resume` cambian el estado de la sesión y de la máquina.
- `Stop` cierra la orden y conserva los contadores.
- `Complete` ocurre al alcanzar el objetivo, agotar el tiempo o por watchdog.
- El cierre de una parada activa se registra antes de calcular el snapshot final.

### OEE

El OEE de una orden se mide sobre el **tiempo que la orden ocupa la máquina**. Cuando el simulador informa de su reloj (`elapsedSeconds` en cada evento) se usa ese tiempo simulado, lo que permite acelerar las sesiones sin falsear el resultado; si no, se usa el reloj de pared desde el arranque, sin pausas. Las paradas en curso se cuentan antes de terminar. `plannedMinutes` es la ventana máxima de la orden, no el denominador.

```text
Ventana                          = tiempo activo de la orden (sin pausas)
Tiempo de producción planificado = max(0, ventana − paradas planificadas)
Tiempo operando                  = max(0, planificado − paradas no planificadas)

Disponibilidad = operando / planificado
Rendimiento    = (ciclo ideal × piezas totales) / operando
Calidad        = piezas buenas / piezas totales
OEE            = disponibilidad × rendimiento × calidad
```

Los tres factores se limitan a `[0, 1]`; los DTO los exponen en porcentaje. El cálculo vive en `OeeCalculator` y no depende de EF Core.

### Retos

`ChallengeEvaluator` evalúa cada sesión completada por separado contra criterios declarativos (`gte`, `lte`, `eq`). Un reto se supera cuando suficientes sesiones (criterio `SessionsCompleted`, una por defecto) cumplen todos los demás criterios a la vez con sus valores finales; así el historial no penaliza un resultado nuevo ni un pico aislado aprueba un reto. Cada intento guarda el resultado, de modo que el histórico es auditable aunque las sesiones cambien después.

## Ingesta idempotente

`EventIngestionService` es el único punto de escritura de eventos. Los eventos de una misma sesión se aplican en orden (64 bloqueos repartidos por sesión); los de sesiones distintas se procesan en paralelo. `TelemetryRetentionService` borra cada hora la telemetría con más de `Simulation:TelemetryRetentionDays` días (7 por defecto) y conserva producción, alarmas, paradas y snapshots.

1. Rechaza `eventId` vacío o tipos desconocidos.
2. Comprueba duplicados por `eventId`.
3. Resuelve máquina y sesión.
4. Aplica el evento al agregado (producción, estado, alarmas, paradas...).
5. Inserta la fila de auditoría y guarda.
6. Publica notificaciones SignalR (`MachineEvent`, `Production`, `OeeUpdated`, `Alarm`, `Downtime`, `SessionState`).

Un `SemaphoreSlim` estático serializa la secuencia lectura-comprobación-escritura dentro de una instancia; el índice único protege ante duplicados entre instancias. La telemetría puede no persistirse (`PersistTelemetryEvents=false`) pero siempre se difunde en vivo.

## Una instancia de máquina por alumno

Las máquinas del catálogo son plantillas compartidas, pero cada alumno trabaja sobre su propia instancia virtual. La restricción es "una sesión activa por **usuario** y máquina" (índice único `(UserId, ActiveMachineId)`), así que una clase entera puede usar el torno a la vez. El estado operativo (en marcha, alarma, mantenimiento) se guarda en la sesión (`SimulationSession.MachineState`). Todas las consultas de máquina (eventos, alarmas, paradas, histórico de OEE) y las notificaciones en tiempo real se filtran por el usuario.

## Contenido

Las lecciones, los bancos de preguntas y los retos viven en `content/` (Markdown con cabecera y JSON; ver `content/README.md`). `ContentLoader` los carga al arrancar y el seeder los sincroniza con la base de datos sin tocar el progreso. En Docker Compose la carpeta se monta en la API, así que editar y reiniciar basta para actualizar la academia. Los tests de contenido validan las reglas de redacción y el cargador informa del fichero exacto si algo está mal formado.

Los ejercicios de las lecciones se corrigen en el servidor (`LessonTasks`): la API envía el Markdown sin respuestas ni soluciones, guarda los intentos en `lesson_task_progress` y no permite completar una lección con ejercicios pendientes. Los objetivos de G-code los verifica el intérprete del navegador y el servidor solo registra el resultado.

## Tiempo real

`FactoryHub` es un hub autenticado. El cliente envía el JWT como query string (`access_token`) porque el handshake WebSocket no admite cabeceras personalizadas. El frontend:

- recibe solo las notificaciones de sus propias sesiones (`Clients.User`, identificado por el claim `nameidentifier`);
- escucha `MachineEvent`, `Telemetry`, `Production`, `Alarm`, `Downtime`, `OeeUpdated` y `SessionState`;
- mantiene un buffer acotado de eventos y telemetría;
- invalida consultas de React Query con throttling para no saturar la API.

## Autenticación

- Registro/login con BCrypt.
- JWT HS256 con `sub`, `nameidentifier`, `name`, `role`, `email`.
- Validación de issuer, audience, expiración y firma.
- El frontend guarda el token en `localStorage`, lo inyecta en cada petición y reacciona a `401` cerrando sesión.
- Login y registro tienen un límite de peticiones por IP (`RateLimiting:AuthPermitLimit`).
- Roles: `Student` por defecto e `Instructor` para los correos de `Auth:InstructorEmails` (vista de clase).

## Modos de simulación

| Modo | Uso | Dependencias |
| --- | --- | --- |
| `Embedded` | Desarrollo local, tests, demo sin broker | Ninguna |
| `Mqtt` | Docker Compose / integración industrial | Mosquitto + simulador Python |

Ambos implementan `ISimulationGateway` y producen el mismo contrato de eventos, por lo que la API y el frontend no cambian.

## Estrategia de pruebas

- **Contenido**: tests que imponen las reglas de redacción (bancos de 15 preguntas o más, generadores válidos, la correcta no destaca por longitud, ejercicios bien formados).
- **Backend**: 44 tests. Los de integración levantan el pipeline real con EF InMemory y un gateway no-op (auth, catálogo, academia, evaluaciones con sorteo y soluciones ocultas, ciclo de simulación, idempotencia, OEE, cambio de herramienta, retos por sesión y progreso demo); los de dominio cubren el modelo de corte, la ventana de OEE con pausas y paradas en curso y el evaluador de retos.
- **Simulador**: 21 tests unitarios del motor (ciclo según Vc y f, desgaste, dispersión de vida, rugosidad, aviso y rotura, cambio de herramienta, sesiones aceleradas idénticas a ×1, ventana planificada, contrato). Uno lee `CuttingProcess.cs` y compara sus constantes con las de Python; .NET y Python comprueban además los mismos valores de referencia.
- **Frontend**: 14 tests con Vitest (intérprete de G-code, modelo de proceso, tareas de lección), además de `tsc -b`, el build de producción y `oxlint`.
- **Simulador embebido**: tests que lo avanzan tick a tick contra una ingesta falsa (×1 frente a ×10, cambio de herramienta, reloj simulado).

## Límites conocidos y siguientes pasos

- Hay un rol de profesor, pero no grupos: un profesor ve a todos los alumnos de la instancia.
- La simulación es determinista solo si se fija `seed`; en producción se usa aleatoria.
- Los snapshots se generan por tiempo y al cerrar sesión; un histórico analítico más rico requeriría agregaciones por turno.
- No hay refresh tokens; el token dura 12 horas por configuración de demo.
- El despliegue Compose es de una sola instancia; la deduplicación entre réplicas depende del índice único de PostgreSQL.
