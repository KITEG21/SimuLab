---
slug: program-structure
title: Program structure
summary: Header, operations, tool changes and a safe ending.
order: 1
minutes: 7
---

## Anatomy of a program

A professional program is organised in three zones.

### Safety header

It sets units, plane, cancellations and coordinate mode, so nothing is inherited from a previous program:

```gcode
G21 G17 G40 G49 G80 G90
```

`G40` cancels radius compensation, `G49` length compensation and `G80` any canned cycle.

### Each operation

An operation always starts the same way: tool, work zero, spindle, approach in XY and **length offset with a safe Z height**:

```gcode
T3 M06
G54
S4500 M03
G00 X20. Y20.
G43 H3 Z50.
M08
```

Repeating this sequence in every operation lets you restart the program from any tool.

### Ending

Retract the tool, switch off coolant and spindle, send Z to reference and end:

```gcode
G00 Z50.
M09
M05
G91 G28 Z0.
G90
M30
```

`G91 G28 Z0.` sends Z to reference *directly from where it is*: in incremental, "0" means "no intermediate point". With `G90 G28 Z0.` it would first pass through the part's Z0.

### Conventions that save mistakes

- One comment per operation: `(T3 END MILL D10 CONTOUR)`.
- The same number for the tool, H and D.
- A decimal point on every value.
- Simulate the complete program before sending it to the machine.
