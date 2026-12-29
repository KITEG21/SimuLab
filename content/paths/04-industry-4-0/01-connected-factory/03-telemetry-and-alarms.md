---
slug: telemetry-and-alarms
title: Telemetry and alarms
summary: Condition monitoring and alarms that call for an action.
order: 3
minutes: 8
---

## Telemetry

Telemetry is the continuous measurement of variables: speed, temperature, vibration, load, counters, states.

### Good practice

- Sample at a rate justified by the dynamics of the variable.
- Always include a timestamp and a unit.
- Filter and aggregate at the edge so the network is not flooded.
- Keep history for trends and audits.
- Version the message schema.

### Condition monitoring

Many failures give warning before they happen. In machining, a tool that is wearing out **increases vibration, spindle load and temperature**. The ISO 10816-1 zones for small machines (class I) are used as a severity reference; the standard was replaced in 2016 by ISO 20816-1, which keeps the same A–D zone system and lists these limits as guidance values:

| Zone | RMS velocity | Interpretation |
| --- | --- | --- |
| A | ≤ 0.71 mm/s | New or recently serviced machine |
| B | ≤ 1.8 mm/s | Acceptable without restrictions |
| C | ≤ 4.5 mm/s | Not fit for the long term: plan an intervention |
| D | > 4.5 mm/s | Risk of damage |

In the virtual plant spindle vibration grows with the real wear of the tool. Because each tool has its own life, the **parts since the last change** counter is only a guide: two tools may reach zone C after 15 or after 30 parts. The signal that warns you in time is the vibration.

### Alarms

Under ISA-18.2, an alarm is an indication that **requires a response from the operator**. If there is nothing to do, it is not an alarm: it is an event or an informational message and is logged as such. Each alarm defines a code, priority, message, probable cause and **expected action**.

On the platform you will see two levels:

- **Warning**: the machine keeps producing, but action is needed soon (for example, high vibration → change the tool).
- **Critical**: the machine has stopped and needs intervention.

### Lifecycle

1. The condition appears and the alarm goes active.
2. The operator **acknowledges** it.
3. The cause is corrected.
4. The condition clears and the alarm returns to normal.

An alarm can return to normal before it is acknowledged; the log keeps both facts.

### Alarm floods

Too many alarms make the operator ignore the important ones. Duplicates are removed, alarms are prioritised and the most frequent ones are reviewed with a Pareto.
