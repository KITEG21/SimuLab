---
slug: protocolos-industriales
title: Protocolos industriales
summary: Buses de campo, OPC UA, MTConnect y MQTT en la misma planta.
order: 3
minutes: 8
---

## Hablar el idioma correcto

### Nivel de campo y control

- **Modbus RTU/TCP**: sencillo y muy extendido; lectura y escritura de registros sin modelo de datos.
- **PROFINET / EtherNet/IP**: redes industriales en tiempo real entre PLC y periferia.
- **EtherCAT**: bus de alta velocidad con ciclos de decenas de microsegundos a 1 ms, típico para sincronizar servos.

### Nivel de planta

- **OPC UA** (IEC 62541): modelo de información con tipos y relaciones, seguridad integrada (certificados, cifrado) y descubrimiento de variables. Hay *companion specifications* por sector; para máquina herramienta, **OPC UA for Machine Tools** (umati).
- **MTConnect**: estándar abierto específico para leer el estado de máquinas herramienta (ejecución, alarmas, posiciones, contadores) por HTTP y XML/JSON.

### Nivel de IoT y nube

**MQTT** es un protocolo ligero de publicación/suscripción para redes poco fiables y muchos dispositivos. No es determinista ni de seguridad funcional: se usa para telemetría, integración y órdenes no críticas. **Sparkplug B** añade sobre MQTT un formato y un ciclo de vida de dispositivos.

### ISA-95

Organiza la integración por niveles: 0 proceso, 1 sensores y actuadores, 2 control y supervisión (PLC, SCADA), 3 gestión de operaciones (MES) y 4 negocio (ERP). Una arquitectura sana evita que la nube hable directamente con un PLC sin una capa intermedia.

```widget
diagram
isa95
```

### En el laboratorio

Las máquinas virtuales publican sus eventos por MQTT, el backend los consume, calcula el OEE y los difunde en tiempo real. Es una versión reducida de una arquitectura de Industria 4.0.
