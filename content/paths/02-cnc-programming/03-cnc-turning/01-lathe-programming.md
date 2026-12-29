---
slug: lathe-programming
title: Programming a lathe
summary: Diameter, G96/G97, G50, feed per revolution and nose radius.
order: 1
minutes: 13
---

## What changes compared with the mill

### Axes and diameter

The lathe works in the **XZ** plane (G18). Z follows the axis of the part (Z+ moves away from the chuck) and X is radial. **X is programmed in diameter**: `X30.` is a 30 mm diameter.

```widget
diagram
lathe-axes
```

On Fanuc lathes (system A) incremental moves are not written with G91 but with **U** (in X, also in diameter) and **W** (in Z). Careful: in that system **G90 is a turning cycle**, not "absolute mode".

### Constant surface speed: G96 and G50

When facing, the diameter changes continuously. With **G96 S180** the control keeps Vc = 180 m/min by recalculating the rpm at every point (n = 1000 · Vc / (π · D)). Near the centre, D tends to zero and the rpm would shoot up: that is why **the speed is capped with G50 S… (maximum rpm) before G96**.

**G97 S…** sets fixed rpm. It is used for centre drilling and for threading.

### Feed per revolution

On the lathe the norm is **G99** (feed in mm/rev): `F0.2` means 0.2 mm per revolution, whatever the speed. G98 returns to mm/min.

### Nose radius compensation

The insert is not a point: it has a radius (0.4 / 0.8 / 1.2 mm). On cylinders and flat faces it does not matter, but on **chamfers, tapers and radii** the shape comes out wrong if it is not compensated. **G41/G42** switch on nose radius compensation; the control needs to know the radius and the tip orientation of each tool.

### A finishing profile

Turning with a chamfer and a taper. The viewer draws Z horizontally and the radius vertically, with the part axis on the bottom line; it includes a time estimate calculated with G96 and G50. Try deleting the `G50 S3000` line and watch the warning.

```widget
gcode-viewer
@lathe
G21 G18 G40 G99
G50 S3000
T0101
G96 S200 M03
G00 X42. Z2.
G00 X26.
G01 Z0 F0.1
G01 X30. Z-2.
G01 Z-25. F0.2
G01 X36. Z-35.
G01 X42.
G00 Z2.
```

### Program a profile

Write the finishing profile of this shaft, with the front face at Z0:

| Section | From | To |
| --- | --- | --- |
| 1 × 45° chamfer | Ø18 at Z0 | Ø20 at Z−1 |
| Cylinder | Ø20 at Z−1 | Ø20 at Z−15 |
| Shoulder (facing) | Ø20 at Z−15 | Ø28 at Z−15 |
| Cylinder | Ø28 at Z−15 | Ø28 at Z−30 |
| Taper | Ø28 at Z−30 | Ø34 at Z−40 |

Approach in G00 to X18. Z2., feed in with G01 to the face and cut the profile with feeds per revolution (F0.1 on the chamfer, F0.15 on the rest). Finish at Ø34 Z−40 and retract with G00. Remember that X is a diameter.

```widget
gcode-viewer
@lathe
@objective toolpath
G21 G18 G40 G99
G50 S3000
T0101
G96 S200 M03
G00 X18. Z2.
@solution
G21 G18 G40 G99
G50 S3000
T0101
G96 S200 M03
G00 X18. Z2.
G01 Z0 F0.1
G01 X20. Z-1.
G01 Z-15. F0.15
G01 X28.
G01 Z-30.
G01 X34. Z-40.
G00 X40.
G00 Z2.
```

### Check yourself

```widget
exercise
question: With G50 S3000 and G96 S200, how many rpm does the spindle turn at Ø40 mm?
answer: 1592
tolerance: 1
unit: rpm
hint: n = 1000 · Vc / (π · D), then check whether it exceeds the G50 limit.
solution: 1000 · 200 / (π · 40) ≈ 1592 rpm, below 3000.
```

```widget
exercise
question: And at Ø15 mm, how many rpm?
answer: 3000
tolerance: 0
unit: rpm
hint: Calculate the G96 rpm and compare them with G50.
solution: G96 would ask for ≈ 4244 rpm; G50 caps it at 3000 rpm.
```

> On the lathe, the G02/G03 direction is defined looking at the plane from Y+. On a front-turret lathe X+ points towards the operator, so the arcs look reversed compared with a drawing with X pointing up. Always check in the control's simulation.
