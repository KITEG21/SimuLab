---
slug: industrial-protocols
title: Industrial protocols
summary: Fieldbuses, OPC UA, MTConnect and MQTT in the same plant.
order: 3
minutes: 8
---

## Speaking the right language

### Field and control level

- **Modbus RTU/TCP**: simple and very widespread; reading and writing registers with no data model.
- **PROFINET / EtherNet/IP**: real-time industrial networks between the PLC and its I/O.
- **EtherCAT**: a high-speed bus with cycles from tens of microseconds to 1 ms, typical for synchronising servos.

### Plant level

- **OPC UA** (IEC 62541): an information model with types and relationships, built-in security (certificates, encryption) and variable discovery. There are *companion specifications* for each sector; for machine tools, **OPC UA for Machine Tools** (umati).
- **MTConnect**: an open standard specific to reading the state of machine tools (execution, alarms, positions, counters) over HTTP and XML/JSON.

### IoT and cloud level

**MQTT** is a lightweight publish/subscribe protocol for unreliable networks and many devices. It is neither deterministic nor functionally safe: it is used for telemetry, integration and non-critical commands. **Sparkplug B** adds a format and a device lifecycle on top of MQTT.

### ISA-95

It organises integration in levels: 0 process, 1 sensors and actuators, 2 control and supervision (PLC, SCADA), 3 operations management (MES) and 4 business (ERP). A sound architecture keeps the cloud from talking directly to a PLC without an intermediate layer.

```widget
diagram
isa95
```

### In the lab

The virtual machines publish their events over MQTT, the backend consumes them, calculates OEE and broadcasts them in real time. It is a scaled-down version of an Industry 4.0 architecture.
