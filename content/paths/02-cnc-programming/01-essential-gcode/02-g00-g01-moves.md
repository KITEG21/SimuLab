---
slug: g00-g01-moves
title: G00 and G01 moves
summary: Rapid to position, feed to cut.
order: 2
minutes: 11
---

## The two basic moves

### G00: rapid positioning

Moves the tool at the machine's maximum speed. **It is never used to cut**: it is for approaching and retracting.

Watch out: depending on the control and its parameters, in G00 each axis may move at its own maximum speed independently. The path **is not necessarily a straight line**: the shorter axis arrives first and the path forms a "dog-leg". That is why moves are separated: first Z goes up, then the tool moves in XY and finally it goes down.

### G01: linear interpolation with feed

Moves in a straight line, with all axes coordinated, at the programmed speed `F`. It is the cutting move.

```gcode
G01 Z-2. F120.
G01 X120. F450.
```

### Modal and inherited

```gcode
G90 G01 X10. Y0. F300.
G91 X20.        (incremental: 20 mm more, at F300)
X20.            (another 20 mm: final X = 50)
G90             (back to absolute)
```

### Common mistakes

- Using G00 inside the material.
- Forgetting `F` and inheriting an unsuitable feed.
- Leaving G91 active and reading the following values as absolute.
- Moving in XY without having raised Z.

### Calculating times

The time of a G01 move is its length divided by F. A 100 mm pass at F500 takes 100 / 500 = 0.2 min = 12 s. Rapids count too: in a program with many holes, the time in G00 can be a large share of the cycle, and shortening moves (ordering the holes well, retracting only as far as needed with G99) reduces the cycle without touching the cutting parameters.

```widget
exercise
question: A 150 mm cutting pass is programmed at F600. How many seconds does it take?
answer: 15
tolerance: 0
unit: s
hint: t = length / F, with F in mm/min. Convert the minutes to seconds.
solution: 150 / 600 = 0.25 min = 15 s.
```

### Visualise the toolpath

Move the slider to step through the program. Dashed grey is G00; amber, cutting inside the material. The program should mill the complete rectangle from X10 to X60 and from Y10 to Y40 at a depth of 1 mm, but it contains **a deliberate mistake**: find the warning, fix it and click *Check program*. The server runs your version and checks that it cuts the whole rectangle: deleting the line with the warning is not enough.

```widget
gcode-viewer
@objective no-warnings
G21 G90
G00 X0 Y0 Z10.
G00 X10. Y10.
G01 Z-1. F150.
G01 X60. F600.
G01 Y40.
G00 X10.
G01 Y10.
G00 Z10.
@solution
G21 G90
G00 X0 Y0 Z10.
G00 X10. Y10.
G01 Z-1. F150.
G01 X60. F600.
G01 Y40.
G01 X10.
G01 Y10.
G00 Z10.
```

### Write your first contour

Now you write the program. With the top face of the part at Z0, mill the outline of a **50 × 30 mm** rectangle at a **depth of 1 mm**, with the lower-left corner at **X0 Y0**:

- Enter at X0 Y0 moving down with G01 at F150.
- Cut the four sides at F400, in whichever direction you prefer.
- Retract the tool with G00 when you finish.

The green path in the viewer is the drawing. The server accepts any way of writing it (absolute or incremental, in one direction or the other) as long as it cuts exactly that and leaves no warnings.

```widget
gcode-viewer
@objective toolpath
G21 G90 G17
G00 X0 Y0 Z5.
(write the plunge and the contour here)
@solution
G21 G90 G17
G00 X0 Y0 Z5.
G01 Z-1. F150.
G01 X50. F400.
G01 Y30.
G01 X0
G01 Y0
G00 Z5.
```
