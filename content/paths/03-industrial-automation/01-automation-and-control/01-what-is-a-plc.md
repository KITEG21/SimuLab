---
slug: what-is-a-plc
title: What is a PLC?
summary: The scan cycle and the logic that controls the plant.
order: 1
minutes: 7
---

## Programmable logic controllers

A **PLC** (*Programmable Logic Controller*) is an industrial computer that reads inputs, runs logic and writes outputs cyclically and deterministically.

### The scan cycle

1. **Read inputs** (sensors, push buttons, states) and store them in a process image.
2. **Run the program** on that image.
3. **Update outputs** (contactors, valves, signals).
4. **Diagnostics and communications**.

The cycle lasts a few milliseconds and repeats forever. That predictable repetition is what makes the PLC suitable for controlling machines.

```widget
diagram
plc-scan
```

In the worst case, an input that changes right after it is read waits a full cycle until the next read and another until the output is written: the maximum response time is about **two scan cycles plus the input filter**.

```widget
exercise
question: A PLC has a 12 ms scan cycle and the input has a 3 ms filter. What is the worst-case input → output response time?
answer: 27
tolerance: 0
unit: ms
hint: Two scan cycles plus the filter.
solution: 2 · 12 + 3 = 27 ms.
```

### Languages (IEC 61131-3)

Ladder diagram (**LD**), function block diagram (**FBD**), structured text (**ST**) and sequential function chart (**SFC**).

### PLC and CNC

The CNC controls toolpaths and axis interpolation. The machine's PLC (on Fanuc, the PMC) handles everything around the machining: doors, tool changer, coolant, chip conveyor, lubrication. In a cell, another PLC coordinates robots, conveyors and machines.

### Example logic

```text
IF door_closed AND part_present AND start_button
THEN allow_cycle
```

### Safety is separate

Safety functions (emergency stops, light curtains, interlocked doors) are not entrusted to standard logic: they are implemented with **safety relays or safety PLCs** certified to ISO 13849 or IEC 62061. Standard logic may *read* their state, but never replace them.

### Good practice

- Document variables and addresses.
- Include diagnostics and fault recovery.
- Version the PLC program like any other software.
