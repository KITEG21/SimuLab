---
slug: xyz-axes
title: X, Y and Z axes
summary: Axis directions, machine and work zeros, absolute and incremental.
order: 3
minutes: 9
---

## The machine coordinate system

Machine tools use a **right-handed** Cartesian system defined in ISO 841. Two rules settle everything:

1. **Z is the spindle axis.** On a vertical mill, Z is vertical.
2. **The positive direction of each axis is the one that moves the tool away from the part.** That is why Z+ goes up and any negative Z value (with the zero on the top face of the part) is *inside* the material.

On a 3-axis vertical mill:

- **X**: longitudinal travel (the longest travel of the table).
- **Y**: cross travel.
- **Z**: vertical travel of the spindle.

### Right-hand rule

With your right hand, the **thumb** points to X+, the **index finger** to Y+ and the **middle finger** to Z+ (upwards on a vertical mill). This is the convention you will find in machine manuals; it keeps you from getting the sign of an approach wrong.

```widget
diagram
mill-axes
```

### On the lathe

The lathe works in **X** (perpendicular to the spindle axis) and **Z** (along the spindle axis). Z+ moves away from the chuck and X+ moves away from the part axis. Almost every lathe programs **X in diameter**: going from X40 to X36 removes 2 mm on the radius.

```widget
diagram
lathe-axes
```

### Machine zero and work zero

- The **machine zero** is a fixed reference defined by the manufacturer; the machine looks for it at start-up (homing).
- The **work zero** (*work offset*, G54–G59) is chosen by the programmer on the part: a corner, the centre of a hole, the top face. During setup its position relative to the machine zero is measured and stored in the control.

```widget
diagram
machine-work-zero
```

### Absolute and incremental

- **G90 (absolute)**: each coordinate is a position relative to the work zero.
- **G91 (incremental)**: each coordinate is a move from the current position.

Mixing them up is one of the most frequent causes of collisions on a real machine. (On Fanuc lathes incremental moves are written with the **U** and **W** addresses, because there G90 is a turning cycle.)

### Check yourself

```widget
exercise
question: The tool is at X10. G91 is executed, followed by X25. and X-5. At which X does it end up?
answer: 30
tolerance: 0
unit: mm
hint: In G91 each value is added to the current position.
solution: 10 + 25 − 5 = 30: the tool ends up at X30.
```

```widget
exercise
question: On a lathe programmed in diameter you go from X48 to X42. How many mm do you cut on the radius?
answer: 3
tolerance: 0
unit: mm
hint: X is the diameter: the depth on the radius is half the difference.
solution: (48 − 42) / 2 = 3 mm.
```
