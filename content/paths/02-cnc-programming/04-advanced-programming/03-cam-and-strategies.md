---
slug: cam-and-strategies
title: CAM and machining strategies
summary: From 3D model to program: roughing and finishing strategies, chip thinning, scallop height and the post-processor.
order: 3
minutes: 20
---

## When toolpaths are not written by hand

A pocket with islands or a mould surface has thousands of points: nobody programs them by hand. **CAM** calculates the toolpaths on the 3D model and a **post-processor** translates them into the specific dialect of the control (Fanuc, Siemens, Heidenhain…) and of the machine (axes, limits, tool change).

### The workflow

1. **Model and stock**: the final part and the starting material.
2. **Coordinate system**: the same work zero the operator will use.
3. **Tools**: a library with the real geometry (diameter, stick-out, nose radius) and toolholders, to detect collisions.
4. **Operations**: roughing, semi-finishing and finishing, each with its strategy and parameters.
5. **Simulation** with material removal and collision detection.
6. **Post-processing** and code review: first lines, tool changes and ending.

### Roughing: constant load

Classic roughing (parallel passes or contour *offset*) makes the cutter engage its full diameter in the corners: the load shoots up and the tool suffers. **Adaptive or trochoidal** strategies (*HSM*, *Dynamic*, *Adaptive*, depending on the CAM vendor) keep the engagement angle constant:

- **Small ae** (5–15 % of the diameter) and **large ap** (the whole cutting length).
- High feeds, because the chip is thin.
- The whole flute is used, not just the tip: the tool lasts longer and the chip volume Q goes up.

### Chip thinning

With a small width of cut, the edge barely enters the material and the real chip is much thinner than the programmed feed per tooth. For ae less than half the diameter:

```text
hex = fz · √(1 − (1 − 2·ae/D)²)
```

With a Ø10 cutter and ae = 1 mm, hex = 0.6 · fz. If the catalogue asks for a 0.05 mm chip, you must program fz ≈ 0.083 mm: with 0.05 the edge would rub and wear out sooner.

### 3D finishing and scallop height

A ball-nose end mill leaves a small scallop between one pass and the next. Its height depends on the cutter radius R and the stepover s:

```text
h = R − √(R² − (s/2)²)  ≈  s² / (8·R)
```

With a Ø10 ball nose (R = 5) and s = 0.5 mm, h ≈ 0.006 mm. Halving the stepover divides the scallop by four but doubles the time: the finish is decided by the roughness the drawing calls for.

### CAM tolerance

CAM approximates curves with straight segments. The **calculation tolerance** (for example, 0.01 mm) sets how far they may stray from the surface. Too large and the part comes out faceted; too small and the program grows so much that the control may not process the blocks in time, so the real feed drops.

### Review what comes out of the post-processor

- The safety header, the zero and the units.
- That every tool change carries its length offset.
- That there are no excessive feeds and no rapids inside the material.
- That the program ends with the machine in a safe position.

CAM does not replace judgement: a badly chosen strategy produces a perfectly valid program that breaks tools.

### Check yourself

```widget
exercise
question: You finish with a Ø8 mm ball nose (R = 4) and want a 0.01 mm scallop. What stepover s do you program? Use h ≈ s² / (8·R).
answer: 0.566
tolerance: 2
unit: mm
hint: Solve for s = √(8 · R · h).
solution: s = √(8 · 4 · 0.01) = √0.32 ≈ 0.566 mm.
```

```widget
exercise
question: A Ø10 mm end mill with ae = 1 mm. The catalogue asks for a chip thickness of 0.06 mm. What fz do you program?
answer: 0.1
tolerance: 2
unit: mm/tooth
hint: With ae = 1 and D = 10, the factor √(1 − (1 − 2·ae/D)²) is 0.6. fz = hex / factor.
solution: fz = 0.06 / 0.6 = 0.10 mm per tooth.
```
