# Contrato MQTT

## Tópicos

| Dirección | Tópico | QoS | Retenido |
| --- | --- | --- | --- |
| Simulador → API | `cnc/{machineCode}/events` | 1 | No |
| API → simulador | `cnc/{machineCode}/commands` | 1 | No |

Máquinas sembradas: `mill-01`, `mill-02`, `lathe-01`. El prefijo es configurable con `Simulation:TopicPrefix` en la API y `TOPIC_PREFIX` en el simulador.

La API se suscribe a `cnc/+/events` al conectar. El simulador se suscribe a `cnc/{code}/commands` para cada máquina activa.

## Envelope de evento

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

- `eventId` debe ser único. La API ignora duplicados y responde `duplicate` si se ingiere por HTTP.
- `machineCode` debe existir en la base de datos.
- `sessionId` es obligatorio para eventos de sesión, producción, paradas y alarmas.
- `occurredAt` se normaliza a UTC si viene vacío.
- `data` es específico del tipo y se persiste como `jsonb`.

## Tipos de evento

| Tipo | `data` | Efecto en la API |
| --- | --- | --- |
| `session.started` | `{ "targetCount": 24 }` | Marca la máquina en marcha y actualiza `lastEventAt` |
| `state.changed` | `{ "state": "Running" }` | Actualiza el estado operativo (`Running`, `Paused`, `Idle`, `Alarm`, `Maintenance`) |
| `production.cycle` | `{ "count": 1, "scrapCount": 0, "cycleSeconds": 6.2 }` | Suma producción, crea `ProductionRecord` y recalcula OEE |
| `alarm.raised` | `{ "code": "SPINDLE_OVERLOAD", "severity": "Critical", "message": "...", "source": "simulator" }` | Crea alarma y pone la máquina en `Alarm` |
| `alarm.cleared` | `{ "code": "SPINDLE_OVERLOAD" }` | Cierra la alarma activa más reciente con ese código |
| `downtime.started` | `{ "reason": "Sobrecarga del husillo", "category": "Unplanned" }` | Abre `DowntimeRecord`; `Planned` → `Maintenance`, resto → `Alarm` |
| `downtime.ended` | `{ "reason": "Sobrecarga del husillo" }` | Cierra la parada abierta y acumula segundos en la sesión |
| `telemetry` | `{ "spindleRpm": 7800, "temperatureC": 41.2, "vibrationMmS": 1.4, "loadPct": 58, "totalCount": 12, "goodCount": 12 }` | Se difunde por SignalR; se persiste solo si `PersistTelemetryEvents=true` |
| `session.completed` | `{ "reason": "Objetivo de producción alcanzado", "totalCount": 24, "goodCount": 23 }` | Completa la sesión, genera snapshot final y libera la máquina |
| `fault.injected` | `{ "fault": "Mantenimiento preventivo programado", "code": "PLANNED_MAINTENANCE", "severity": "Info", "message": "..." }` | Se audita y difunde; útil para el laboratorio y el reto de exploración |

## Comandos

Envelope enviado por la API al simulador:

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

| Comando | Efecto |
| --- | --- |
| `start` | Crea el simulador de la sesión y emite `session.started` |
| `pause` | Pausa el avance; emite `state.changed` |
| `resume` | Reanuda la producción |
| `tool-change` | En el siguiente tick inicia una parada no planificada de 8 s y repone la herramienta (desgaste a 0) |
| `stop` | Detiene la sesión desde el simulador |
| `reset` | Descarta el simulador local |

Solo `start` requiere `config`; en los demás casos el simulador usa el `sessionId` para localizar la sesión activa.

## Modelo de proceso

Las dos implementaciones (`CuttingProcess` en .NET y `cnc_simulator/process.py`) comparten las mismas constantes:

- **Ciclo real** = ciclo ideal × (0,35 + 0,65 × 1,3² / (v · f)), con v y f relativos al nominal. El ciclo ideal corresponde a Vc y f al 130 %.
- **Desgaste por pieza** = base del perfil × v³ × f / vida de la herramienta (Taylor extendido, n = 0,25 y a = 0,5).
- **Vida de la herramienta**: cada herramienta nueva sortea su vida relativa (normal, σ = 0,25, entre 0,55 y 1,5). El contador de piezas no predice la rotura; la vibración, sí.
- **Rugosidad** Ra = 2,0 µm × f²; por encima de 0,95 × 3,2 µm aparecen rechazos.
- **Scrap** = tasa base + sensibilidad × desgaste³ + rechazos por rugosidad.
- **Tiempo simulado**: cada evento lleva `elapsedSeconds` (segundos activos de la sesión). La API mide el OEE y la duración de las paradas con ese reloj. Las sesiones aceleradas avanzan en sub-pasos de 1 s, así que dan el mismo resultado a ×1 que a ×10.
- **Telemetría**: rpm ∝ Vc (8000 rpm nominales en fresadora, 2400 en torno); vibración, carga y temperatura crecen con el desgaste. Cada muestra incluye `partsSinceToolChange`.
- Con desgaste ≥ 0,6 se emite la alarma `TOOL_WEAR` (`Warning`, la máquina sigue cortando). Con desgaste ≥ 1 la herramienta rompe: alarma crítica `SPINDLE_OVERLOAD` y 20 s de parada no planificada; tras la reparación la herramienta es nueva.
- Al agotarse la ventana planificada la orden se cierra con lo producido (`Tiempo planificado agotado`).

## Perfiles de fallo

| Perfil | Comportamiento |
| --- | --- |
| `none` | Desgaste lento (0,012 por pieza a Vc nominal); scrap base 0,4 % |
| `random` | Scrap base 2 %; atascos de viruta esporádicos con alarma crítica `RANDOM_STOP` (6–14 s) |
| `breakdown` | La herramienta empieza al 50 % de desgaste: sin cambio a tiempo, rompe tras unas pocas piezas |
| `quality-drift` | Desgaste rápido (0,04 por pieza) y scrap muy sensible al desgaste |
| `planned-maintenance` | Parada planificada de 8 s al 25 % del lote, que incluye cambio de herramienta |

## Probar el flujo

```bash
# Escuchar eventos de todas las máquinas (cuenta de solo lectura)
mosquitto_sub -h localhost -u lab -P lab -t 'cnc/+/events' -v

# Publicar un evento manual: solo la cuenta del simulador puede hacerlo
mosquitto_pub -h localhost -u simulab-simulator -P "$MQTT_SIMULATOR_PASSWORD" -t 'cnc/mill-01/events' -q 1 -m '{
  "eventId": "11111111-1111-1111-1111-111111111111",
  "machineCode": "mill-01",
  "sessionId": "b0f4e0c5-4a32-4c31-8c2a-9f0a8f8a7a11",
  "type": "telemetry",
  "occurredAt": "2026-12-11T18:45:12Z",
  "data": { "spindleRpm": 7200, "loadPct": 55 }
}'
```

> Un evento manual con un `sessionId` inexistente o inactivo se rechaza/ignora según el tipo. Para ver el flujo completo, inicia una sesión desde la UI o publica el comando `start`.

## Configuración del simulador

| Variable | Por defecto | Descripción |
| --- | --- | --- |
| `MQTT_HOST` | `localhost` | Host del broker |
| `MQTT_PORT` | `1883` | Puerto |
| `MQTT_USERNAME` / `MQTT_PASSWORD` | vacío | Credenciales (en Docker Compose, `simulab-simulator` y `MQTT_SIMULATOR_PASSWORD`) |
| `MQTT_CLIENT_ID` | `simulab-simulator` | Client ID |
| `TOPIC_PREFIX` | `cnc` | Prefijo de tópicos |
| `MACHINES` | `mill-01,mill-02,lathe-01` | Máquinas a simular |
| `TICK_SECONDS` | `1.0` | Intervalo del bucle |
| `SIMULATOR_TIME_SCALE` | `1.0` | Aceleración del tiempo simulado |
| `LOG_LEVEL` | `INFO` | Nivel de log |

## Fallback HTTP

Para entornos donde el simulador no puede alcanzar el broker, existe `POST /api/ingest/events` con la cabecera `X-Ingest-Key`. Acepta el mismo envelope y devuelve:

- `202 Accepted` para eventos aplicados.
- `200 OK` con `outcome: "Duplicate"` para duplicados.
- `400 Bad Request` para eventos inválidos.
- `401 Unauthorized` si la clave no coincide.

La ruta MQTT es la recomendada en la demo; la ruta HTTP sirve para integraciones puntuales y pruebas.

## Seguridad

El broker incluido **no admite clientes anónimos**. Las contraseñas se generan al arrancar a partir de variables de entorno (`infra/mosquitto/entrypoint.sh`), y una ACL limita qué puede hacer cada cuenta:

| Cuenta | Lee | Escribe |
| --- | --- | --- |
| `simulab-api` | `cnc/+/events` | `cnc/+/commands` |
| `simulab-simulator` | `cnc/+/commands` | `cnc/+/events` |
| `lab` | `cnc/+/events` | — |

La cuenta `lab` es para el laboratorio IIoT: los alumnos pueden observar el tráfico, pero no inyectar eventos ni detener sesiones ajenas. En Docker Compose, el puerto 1883 solo escucha en `127.0.0.1`.

Para un despliegue real, añade TLS al listener, cambia las contraseñas por defecto (`MQTT_API_PASSWORD`, `MQTT_SIMULATOR_PASSWORD`, `MQTT_LAB_PASSWORD`) y mantén la ingesta HTTP detrás de la red interna rotando `X-Ingest-Key`.
