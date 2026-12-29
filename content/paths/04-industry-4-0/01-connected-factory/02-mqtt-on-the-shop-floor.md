---
slug: mqtt-on-the-shop-floor
title: MQTT en planta
summary: Broker, temas, calidad de servicio e idempotencia.
order: 2
minutes: 7
---

## Publicar y suscribir

MQTT usa un modelo **publicación/suscripción** con un **broker** central.

- **Publicador**: publica mensajes en un tema.
- **Suscriptor**: se suscribe a los temas que le interesan.
- **Broker**: recibe, filtra y distribuye. Publicadores y suscriptores no se conocen entre sí.

```widget
diagram
mqtt-pubsub
```

### Temas

Son jerárquicos y se separan con barras:

```text
cnc/mill-01/events
cnc/mill-01/commands
cnc/+/events
cnc/#
```

`+` coincide con exactamente un nivel; `#` con todos los niveles restantes y solo puede ir al final. Un suscriptor de `cnc/+/events` recibe los eventos de todas las máquinas, pero no `cnc/mill-01/telemetry/temp`.

### Calidad de servicio (QoS)

- **0**: como mucho una vez (puede perderse).
- **1**: al menos una vez (puede **duplicarse**).
- **2**: exactamente una vez (más intercambio de mensajes).

Con QoS 1 el consumidor debe ser **idempotente**: en esta plataforma cada evento lleva un `eventId` único y los duplicados no vuelven a sumar producción.

### Retenidos y última voluntad

Un mensaje **retenido** entrega el último valor a quien se suscribe después. El **testamento** (*last will*) lo publica el broker si un cliente se desconecta sin avisar: sirve para marcar una máquina como desconectada.

### Seguridad

TLS, autenticación por usuario o certificado y ACL por tema. En el laboratorio el broker es local y educativo.
