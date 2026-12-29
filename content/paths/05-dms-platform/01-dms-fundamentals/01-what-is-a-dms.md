---
slug: what-is-a-dms
title: What is a DMS
summary: The three systems that run a digital plant.
order: 1
minutes: 4
---

## Digital Manufacturing System

A **DMS** brings together the systems that plan, execute and measure manufacturing. On this platform you work with three modules:

| Module | Question it answers | Data it handles |
| --- | --- | --- |
| **MES** | What is being made now and how is it going? | Work orders, stations, good parts and scrap |
| **OEE** | How efficiently are the machines producing? | Availability, performance, quality |
| **WMS** | Is the material where it is needed? | Stock in the warehouse and at the line, receiving, picking |

### Why they are integrated

No module works in isolation: if the WMS does not supply the line, the machine stops and the MES delays the order; that stop shows up as an availability loss in OEE.

### Where it fits

In the ISA-95 pyramid these systems live at level 3 (operations management), between the ERP, which decides what is sold and bought, and plant control (PLC, SCADA), which moves the machines. The MES turns the ERP plan into concrete orders for each station and reports back what really happened: parts, times, stops and consumption.

```widget
diagram
isa95
```

### An example chain

1. The ERP plans 500 brackets for Friday.
2. The MES creates the order and releases it on the mill when there is capacity.
3. The WMS reserves the material and prepares the picking to the line.
4. The mill consumes material from the line and the MES counts good parts and scrap.
5. OEE shows how much of the assigned time turned into good parts.

> The simulator's times and parameters are for teaching.
