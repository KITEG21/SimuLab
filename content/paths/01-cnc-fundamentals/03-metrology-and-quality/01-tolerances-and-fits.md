---
slug: tolerances-and-fits
title: Tolerances and fits
summary: Dimensions, ISO tolerances and how two parts fit together.
order: 1
minutes: 8
---

## No part measures exactly what the drawing says

Every functional dimension carries a **tolerance**: the range within which the part is acceptable. A "bad" part (scrap) is one that falls outside that range on some characteristic.

### Ways of specifying it

- **Explicit deviations**: `25 ±0.02` or `25 +0.05/0`.
- **ISO 286 tolerances** (hole-shaft): `Ø20 H7`, `Ø20 g6`. The letter gives the position relative to the nominal size and the number, the **IT grade** (width). For Ø20, IT7 is 21 µm.
- **General tolerances** (ISO 2768-m, for example): apply to the dimensions that have no tolerance of their own.
- **Geometric tolerances** (ISO 1101): flatness, perpendicularity, position, concentricity… They control form and orientation, not just size.

### Fits

When a shaft goes into a hole, the combination of tolerances defines the **fit**:

| Fit | Example | Behaviour |
| --- | --- | --- |
| Clearance | H7/g6 | Slides or rotates (guides, free-running shafts) |
| Transition | H7/k6 | May end up with a little clearance or a little interference |
| Interference | H7/p6 | Pressed or shrink-fitted |

```widget
diagram
tolerances-fits
```

```widget
exercise
question: A Ø20 H7 hole has a lower deviation of 0 and an IT7 tolerance of 21 µm. What is the maximum allowed diameter?
answer: 20.021
tolerance: 0
unit: mm
hint: H means the minimum size is the nominal one; add the tolerance in mm.
solution: 20 + 0.021 = 20.021 mm (the minimum is 20.000 mm).
```

### Why it matters on CNC

A tolerance of ±0.01 mm forces you to control tool wear, machine temperature and measurement. One of ±0.2 mm does not. Asking for more precision than needed makes the part more expensive without making it better.
