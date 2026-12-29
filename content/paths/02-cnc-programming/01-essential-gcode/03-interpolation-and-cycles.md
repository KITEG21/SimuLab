---
slug: interpolation-and-cycles
title: Circular interpolation and canned cycles
summary: Arcs with I/J and R, drilling with G81/G83 and subprograms.
order: 3
minutes: 13
---

## Circular interpolation

**G02** describes a clockwise arc and **G03** a counterclockwise one, looking at the working plane from the positive side of the third axis (in G17, from above). The arc is defined by its **end point** plus:

- **I, J**: *incremental* distances from the start point to the centre (in X and Y).
- **R**: the radius. With a positive R the control picks the arc of 180° or less; with a **negative R**, the one over 180°. A full circle cannot be programmed with R: it needs I/J.

The two blocks below describe the **same** semicircle starting from X0 Y0 (they are alternatives, not a program):

```gcode
G02 X50. Y0. I25. J0. F300.   (centre at X25 Y0)
G02 X50. Y0. R25. F300.       (same arc with a radius)
```

### Worked example

The tool is at X40 Y10 and the block is `G03 X20. Y30. I-20. J0`. The centre is at (40 − 20, 10 + 0) = X20 Y10. The radius is the distance from the start to the centre (20 mm) and the end (X20 Y30) is also 20 mm from the centre: the arc is consistent. If the two distances do not match, the control raises an alarm.

```widget
exercise
question: The tool is at X50 Y20 and you program G02 … I-15. J10. What is the X coordinate of the centre?
answer: 35
tolerance: 0
unit: mm
hint: I is the distance in X from the start point to the centre.
solution: Centre X = 50 + (−15) = 35.
```

### Draw an arc

A counterclockwise quarter circle centred on the origin. Change G03 to G02 and see why the arc goes the long way round (270°).

```widget
gcode-viewer
G21 G90 G17
G00 X0 Y0 Z5.
G00 X30. Y0.
G01 Z-1. F150.
G03 X0 Y30. I-30. J0 F400.
G01 X0 Y0
G00 Z5.
```

### Program a rounded corner

Mill at a depth of 1 mm (Z−1) the outline of a 60 × 40 mm plate with the lower-left corner at X0 Y0 and the **lower-right corner rounded with R10**. Enter at X0 Y0 with G01 at F150 and cut the contour at F400. You may use R or I/J, and whichever direction you like: think about whether the arc is G02 or G03 for the direction you cut it in.

```widget
gcode-viewer
@objective toolpath
G21 G90 G17
G00 X0 Y0 Z5.
G01 Z-1. F150.
@solution
G21 G90 G17
G00 X0 Y0 Z5.
G01 Z-1. F150.
G01 X50. F400.
G03 X60. Y10. R10.
G01 Y40.
G01 X0
G01 Y0
G00 Z5.
```

## Canned drilling cycles

A canned cycle sums up a repetitive sequence in a single block. While it is active, each new XY position repeats the cycle; `G80` cancels it.

| Cycle | Use |
| --- | --- |
| G81 | Simple drilling |
| G82 | Drilling with a dwell at the bottom (countersinks) |
| G83 | Peck drilling (Q = depth of each peck) to clear chips |
| G84 | Tapping (feed synchronised with the spindle) |

In `G81 X20. Y20. Z-12. R2. F100.`, **Z** is the bottom of the hole and **R** the plane from which it starts feeding. **G98** retracts to the initial plane between holes (to clear clamps); **G99** only to R (faster).

```widget
diagram
g81-cycle
```

```widget
gcode-viewer
G21 G90 G17
G00 X0 Y0 Z20.
G98 G81 X20. Y20. Z-12. R2. F100.
X40.
X60.
G80
G00 Z20.
```

### Program a hole pattern

After changing to the drill (T2), drill **three holes 8 mm deep** (bottom at Z−8) at X15, X30 and X45, all at Y20, with a G81 cycle, an R plane at 2 mm and F120. Do not forget the length offset of the new tool before moving down.

```widget
gcode-viewer
@objective toolpath
G21 G90 G17
T2 M06
S1500 M03
G00 X15. Y20.
(complete the program)
@solution
G21 G90 G17
T2 M06
S1500 M03
G00 X15. Y20.
G43 H2 Z20.
G99 G81 X15. Y20. Z-8. R2. F120.
X30.
X45.
G80
G00 Z50.
```

### Subprograms

Repeated operations (a hole pattern, a contour on several parts) are written once in a subprogram that is called with `M98 P…` and ends with `M99`. Fewer lines, fewer copy-paste mistakes.
