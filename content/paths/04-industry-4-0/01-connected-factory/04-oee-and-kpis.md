---
slug: oee-and-kpis
title: OEE and the six big losses
summary: Availability, performance and quality, and where every point is lost.
order: 4
minutes: 14
---

## Overall Equipment Effectiveness

**OEE** measures how much of the planned time turns into good parts at the ideal rate:

```text
Availability = Operating time / Planned production time
Performance  = (Ideal cycle time × Total parts) / Operating time
Quality      = Good parts / Total parts
OEE          = Availability × Performance × Quality
```

### Times

- **Planned production time**: the time the equipment is assigned to produce, excluding planned stops (preventive maintenance, scheduled breaks).
- **Operating time**: the above minus unplanned stops.
- **Ideal cycle**: the fastest cycle the process allows. If someone measures "performance" of 110 %, the ideal cycle is badly defined.

### Example

- A 120 min window (7200 s), with 600 s of planned maintenance.
- 600 s of unplanned stops → operating time 6000 s.
- Ideal cycle 6 s; 900 parts, 873 good.

```text
Availability = 6000 / 6600     ≈ 90.9 %
Performance  = (6 · 900) / 6000 = 90 %
Quality      = 873 / 900        = 97 %
OEE          = 0.909 · 0.90 · 0.97 ≈ 79.4 %
```

```widget
diagram
oee-times
```

### The six big losses

| Factor | Loss | Example |
| --- | --- | --- |
| Availability | Breakdowns | Tool breakage, spindle failure |
| Availability | Unplanned stops | Material shortage, waiting, no operator |
| Availability | Setup and adjustments | Changeover, tool change, adjustments |
| Performance | Minor stops | Chip jams of a few seconds that nobody records |
| Performance | Reduced speed | Running below the reference Vc or feed |
| Quality | Process defects | Scrap and rework during the series |
| Quality | Start-up losses | Bad parts until the machine stabilises |

(Nakajima's original classification groups unplanned stops that are not breakdowns under *setup and adjustments* or *minor stops*; many plants separate them, as here.)

Classifying each stop by its cause (you will do it in the operator view) is what lets you build a loss Pareto and attack the biggest one.

### Check yourself

```widget
exercise
question: An 8 h shift with a 30 min scheduled break and 45 min of breakdowns. What is the availability? (in %)
answer: 90
tolerance: 1
unit: %
hint: Planned time = 480 − 30 min. Operating time = planned − breakdowns.
solution: (450 − 45) / 450 = 405 / 450 = 90 %.
```

```widget
exercise
question: Ideal cycle 30 s. In 405 operating minutes 700 parts were made. What is the performance? (in %)
answer: 86.4
tolerance: 1
unit: %
hint: Performance = ideal cycle · parts / operating time (in the same units).
solution: 30 · 700 = 21,000 s = 350 min; 350 / 405 ≈ 86.4 %.
```

### How it is measured in the virtual plant

The OEE of each order is calculated **over the time the order has occupied the machine** (from start until now or until it closed, excluding pauses). The live value describes how the order is doing at that moment, and an order that finishes before its window is not penalised for time it no longer needs.

Each machine's ideal cycle corresponds to the **catalogue's maximum cutting speed and feed (130 %)**. With both at 100 % performance is around 69 %. Raising the speed improves it, but wears the tool out sooner: more scrap (quality) and more changes or breakages (availability). Raising the feed wears less, but at 130 % the finish exceeds the drawing limit and rejects appear. A high OEE comes from balancing the three factors, not from squeezing one.

Sessions can be sped up (×2, ×5, ×10): OEE is measured in simulator time, so the result does not depend on the simulation speed.

As a reference, 85 % is often quoted as "world-class" OEE in discrete manufacturing. More important than the number is using it to ask where the time is being lost.
