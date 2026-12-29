---
slug: introduction-to-gcode
title: Introduction to G-code
summary: The language of the machine, block by block.
order: 3
minutes: 10
---

## Reading a program

A CNC program is a sequence of **blocks** (lines). Each block contains **words**: a letter followed by a number.

- **G**: preparatory functions (type of motion, units, planes, compensations).
- **M**: miscellaneous functions (spindle, coolant, tool change, end of program).
- **X / Y / Z**: coordinates.
- **F**: feed. **S**: spindle speed. **T**: tool.
- **H / D**: length and radius offset numbers.

### Minimal example (mill, Fanuc-type control)

```gcode
%
O1001 (FACING)
G21 G17 G40 G49 G80 G90   (mm, XY plane, cancellations, absolute)
T1 M06                    (tool 1 to the spindle)
G54                       (work zero 1)
S3000 M03                 (spindle clockwise)
G00 X-10. Y0.             (rapid approach in XY)
G43 H1 Z50.               (length offset 1 and safe descent)
M08                       (coolant on)
G00 Z2.
G01 Z-1. F150.            (enter the material)
G01 X110. F600.           (cutting pass)
G00 Z50.                  (retract)
M09                       (coolant off)
M05                       (spindle stop)
G91 G28 Z0.               (Z to reference)
M30                       (end of program)
%
```

### What must never be missing

- **G43 H after every tool change.** Without a length offset the control does not know how long the tool is: the tip does not reach the programmed depth or, worse, crashes into the part. The H number usually matches the tool number.
- **The decimal point.** On many Fanuc controls `X10` without a point is read in the least input increment (0.001 mm), that is, 0.010 mm, unless a parameter enables calculator-style programming. Always write `X10.`.

### Modal codes

G00/G01, G90/G91, G21, G54, F and S stay active until another code changes them. That is why a program can be short, and also why an inherited mode is dangerous: an `X80.` block after a `G01 F600.` cuts at F600 even though it has no G.

### Good practice

Comment the blocks, declare units and cancellations at the start, number tools and offsets consistently and keep operations separate. A readable program is much faster to verify and debug.

### Fix the program

This program is missing something essential after the tool change. Edit it until the viewer shows no warnings.

```widget
gcode-viewer
@objective no-warnings
G21 G17 G40 G49 G80 G90
T1 M06
G54
S3000 M03
G00 X-10. Y0.
G00 Z50.
G00 Z2.
G01 Z-1. F150.
G01 X110. F600.
G00 Z50.
M30
@solution
G21 G17 G40 G49 G80 G90
T1 M06
G54
S3000 M03
G00 X-10. Y0.
G43 H1 Z50.
G00 Z2.
G01 Z-1. F150.
G01 X110. F600.
G00 Z50.
M30
```
