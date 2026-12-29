---
slug: mqtt-on-the-shop-floor
title: MQTT on the shop floor
summary: Broker, topics, quality of service and idempotency.
order: 2
minutes: 7
---

## Publish and subscribe

MQTT uses a **publish/subscribe** model with a central **broker**.

- **Publisher**: publishes messages on a topic.
- **Subscriber**: subscribes to the topics it is interested in.
- **Broker**: receives, filters and distributes. Publishers and subscribers do not know each other.

```widget
diagram
mqtt-pubsub
```

### Topics

They are hierarchical and separated by slashes:

```text
cnc/mill-01/events
cnc/mill-01/commands
cnc/+/events
cnc/#
```

`+` matches exactly one level; `#` matches all remaining levels and can only go at the end. A subscriber to `cnc/+/events` receives the events of every machine, but not `cnc/mill-01/telemetry/temp`.

### Quality of service (QoS)

- **0**: at most once (it may be lost).
- **1**: at least once (it may be **duplicated**).
- **2**: exactly once (more message exchanges).

With QoS 1 the consumer must be **idempotent**: on this platform every event carries a unique `eventId` and duplicates do not add production again.

### Retained messages and last will

A **retained** message delivers the last value to anyone who subscribes later. The **last will** is published by the broker if a client disconnects without warning: it is used to mark a machine as disconnected.

### Security

TLS, authentication by user or certificate and per-topic ACLs. In the lab the broker is local and for teaching.
