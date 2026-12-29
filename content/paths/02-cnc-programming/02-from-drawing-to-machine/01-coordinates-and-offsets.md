---
slug: coordinates-and-offsets
title: Zeros and offsets
summary: Work zero, tool length and radius, and wear.
order: 1
minutes: 11
---

## References that change everything

A correct program is only safe if the machine knows where the part is and what each tool is like.

### Work zero (G54–G59)

Stores the position of the part's zero relative to the machine zero. Each setup can have its own: with two vices on the table, G54 for one and G55 for the other. Switching from G54 to G55 shifts the whole program.

```widget
diagram
machine-work-zero
```

### Tool length (G43 H)

Each tool sticks out of the spindle by a different length. It is measured (with a presetter, a tool probe or by touching off a reference) and stored in the **H** offset. `G43 H5` adds that length so the tip reaches the programmed height. `G49` cancels it.

### Tool radius (G41/G42 D)

Radius compensation lets you program **the contour of the part** and have the control offset the toolpath by the real radius of the cutter:

- **G41**: tool to the left of the contour, looking in the feed direction.
- **G42**: to the right.
- **G40**: cancels.

Compensation is switched on and off on a **linear lead-in and lead-out move** outside the contour: the control needs that segment to shift by the radius before touching the part.

```widget
diagram
cutter-compensation
```

### Wear offsets

As well as the geometry, the control stores a **wear** value for each H and each D. If an outside contour comes out 0.03 mm oversize, the radius wear is adjusted by −0.015 mm (half, because the error on the diameter is twice the error on the radius) without touching the program.

### Setup

1. Mount and clamp the part; check that the clamping does not interfere with the toolpaths.
2. Locate the work zero with a probe or an edge finder and store it in G54.
3. Measure the length of each tool and store it.
4. Check that H and D match what the program calls for.
5. Simulate, dry run and machine the first article carefully.

A wrong offset causes a crash even if the program is perfect.

### Check yourself

```widget
exercise
question: An outside contour comes out 0.04 mm oversize on the diameter. How much do you change the cutter's radius wear? (with sign)
answer: -0.02
tolerance: 0
unit: mm
hint: The error on the diameter is split over two sides. If there is extra material, the tool must move closer.
solution: −0.04 / 2 = −0.02 mm.
```

```widget
exercise
question: G54 holds X-312.500. The program commands G00 X40. At which machine X does the tool stop?
answer: -272.5
tolerance: 0
unit: mm
hint: Machine position = offset + programmed value.
solution: −312.5 + 40 = −272.5.
```
