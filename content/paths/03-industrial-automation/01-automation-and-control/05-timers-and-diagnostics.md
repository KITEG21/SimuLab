---
slug: timers-and-diagnostics
title: Timers, counters and diagnostics
summary: TON, TOF and CTU, and how to locate a fault by reading the I/O table.
order: 5
minutes: 15
---

## When time and counting matter

Combinational logic decides based on what is happening *now*. Many machine functions depend on what happened before: waiting for the pressure to settle, letting a fan run on after stopping, counting parts to close a box. That is what IEC 61131-3 timers and counters are for.

### Timers

| Block | Name | Behaviour |
| --- | --- | --- |
| **TON** | On-delay | Output Q turns on once the input has been on for PT seconds. If the input drops earlier, it resets |
| **TOF** | Off-delay | Q turns on with the input and stays on PT seconds after it drops |
| **TP** | Pulse | When the input turns on, Q gives a pulse of fixed length PT |

The simulator in the previous lesson uses a **TON**: the coolant pump starts 3 s after the spindle. A **TOF** would do the opposite, for example keeping the oil mist extractor running 30 s after stopping.

A timer counts **scan cycles**: its resolution is never better than the cycle time. With a 10 ms cycle, a 3 s TON finishes between 3.00 and 3.01 s later.

### Counters

A **CTU** (count-up counter) adds 1 on each **rising edge** of its input (when it goes from 0 to 1), not while it is 1. Its output Q turns on when it reaches the preset value PV, and a reset input sets it back to zero. If it counted the level instead of the edge, a part that takes 200 ms to pass a sensor with a 10 ms cycle would be counted 20 times.

### Diagnosing with the I/O table

When a machine "does not do what it should", the method is always the same:

1. **Does the signal reach the PLC?** Check the input in the field and in the process image. If the sensor is on but the input is not, the problem is in the wiring, the sensor or the card.
2. **Does the program use it as expected?** Follow the rung online: which contact is not letting current through.
3. **Does the command go out?** If the coil is 1 but the actuator does not move, the fault is after the PLC: relay, contactor, valve, fuse.

Changing the program comes last: most faults on a machine that used to work are in the field, not in the logic.

### Practise diagnosing

Go back to the simulator and load each faulty scenario. Before touching the program checkboxes, describe the symptom and locate the guilty contact with the table:

```widget
simulator
plc-ladder
```

| Symptom | Question that solves it |
| --- | --- |
| The spindle stops when START is released | Is there a branch that holds the rung when START is 0? |
| The spindle never starts | Which series contact blocks current with STOP at rest? |
| It starts with the door open | Which condition is missing in series? |

### Check yourself

```widget
exercise
question: A TON with PT = 2.5 s runs on a PLC with a 50 ms scan cycle. What is the minimum number of cycles with the input on needed to turn Q on?
answer: 50
tolerance: 0
unit: cycles
hint: Divide the preset time by the cycle time.
solution: 2500 ms / 50 ms = 50 cycles.
```

```widget
exercise
question: A CTU with PV = 24 counts parts to close boxes. 100 parts have passed since the last reset and the counter resets each time a box is closed. How many parts are in the box being filled?
answer: 4
tolerance: 0
unit: parts
hint: Every 24 parts a box is closed and the counter goes back to zero.
solution: 100 = 4 · 24 + 4: four boxes have been closed and the fifth holds 4 parts.
```
