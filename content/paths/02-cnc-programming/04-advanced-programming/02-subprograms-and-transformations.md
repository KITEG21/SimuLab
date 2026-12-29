---
slug: subprograms-and-transformations
title: Subprograms and transformations
summary: Repeats with M98, depth passes, local zeros, rotation and mirroring of the coordinate system.
order: 2
minutes: 17
---

## Write once, machine many times

### Subprograms with repeats

`M98` calls a subprogram that ends with `M99`. Almost every control lets you repeat it: on Fanuc, `M98 P1000 L4` or, depending on the series, `M98 P41000` (the first four digits are the repeats and the last four the program number). Check your control's manual before using it.

### Depth passes with incremental moves

A classic trick: the subprogram moves down one pass **incrementally** and cuts the contour. Repeating it N times, each call goes a little deeper.

```gcode
O1000 (ONE 1.5 MM PASS)
G91 G01 Z-1.5 F150.
G90 G01 X60. F500.
Y40.
X0
Y0
M99
```

```gcode
G00 X0 Y0 Z1.
G01 Z0 F150.          (the tool starts touching the face)
M98 P1000 L4          (four passes: Z−1.5, −3, −4.5 and −6)
G90 G00 Z50.
```

Two details avoid surprises: the subprogram returns to **G90** before moving in XY, and the main program makes sure it is in G90 at the end.

### Local zero: G52

`G52 X100. Y0` temporarily shifts the work zero 100 mm in X **without touching G54**. With several identical parts on the table you program one and machine it at each position:

```gcode
G52 X0 Y0     M98 P2000
G52 X100. Y0  M98 P2000
G52 X200. Y0  M98 P2000
G52 X0 Y0     (cancels the shift)
```

(In a real program, each `G52` and each `M98` goes in its own block.)

### Rotation: G68

`G68 X0 Y0 R45.` rotates the coordinate system 45° around X0 Y0; `G69` cancels it. It is used for the same feature repeated at an angle (radial slots, rotated pockets) without recalculating coordinates with sines and cosines.

### Mirroring: G51.1

`G51.1 X0` creates the mirror image about the line X = 0; `G50.1` cancels it. Careful: mirroring **reverses the direction of arcs (G02 ↔ G03) and of compensation (G41 ↔ G42)**, so a climb-milling pass becomes conventional. That is why many programmers prefer to write out the complete mirrored part.

### When to use each tool

| Need | Tool |
| --- | --- |
| Same operation on several parts or positions | Subprogram + `G52` (or several G54–G59 zeros) |
| Same shape at several depths | Incremental subprogram with repeats |
| Feature repeated at an angle | `G68` or a macro |
| Family of parts with variable dimensions | Macro with arguments (`G65`) |

### Check yourself

```widget
exercise
question: A contour has to go down 7.5 mm in equal passes of at most 2 mm using an incremental subprogram. What is the minimum number of repeats (L) you program?
answer: 4
tolerance: 0
unit: repeats
hint: Divide the total depth by the maximum per pass and round up.
solution: 7.5 / 2 = 3.75 → 4 passes of 1.875 mm.
```

```widget
exercise
question: With G52 X150. active on a G54 located at machine X−400, the program commands G00 X20. At which machine X does the tool stop?
answer: -230
tolerance: 0
unit: mm
hint: Add the work zero, the local shift and the programmed value.
solution: −400 + 150 + 20 = −230.
```
