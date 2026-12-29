---
slug: four-and-five-axis
title: 4- and 5-axis machining
summary: Rotary axes, machine configurations, 3+2 with a tilted plane and continuous 5-axis with TCP.
order: 4
minutes: 18
---

## More axes, fewer setups

A 3-axis mill only reaches the part from above. Each new face means unclamping, turning and re-referencing, and every setup adds error. Rotary axes let you orient the part or the tool and machine several faces in a single setup.

### Rotary axes

Under ISO 841, **A rotates around X, B around Y and C around Z**. The positive direction follows the right-hand rule: with the thumb pointing in the positive direction of the linear axis, the fingers show the positive rotation.

```widget
diagram
five-axis
```

### Machine configurations

| Configuration | Rotary axes | Strengths | Limitations |
| --- | --- | --- | --- |
| Table-table (trunnion) | A + C or B + C on the table | Rigid, compact, good for small parts | The part must fit and be light |
| Head-head | B + C on the head | Large, heavy parts that do not move | More complex and less rigid head |
| Table-head | One on the table and one on the head | A compromise between both | Kinematics harder to program by hand |

A **fourth axis** (usually A, with an indexer on the table) is already enough to machine every side face of a long part.

### 3+2: positional

The rotary axes **are positioned and locked**; then the machining is done in 3 axes on a tilted plane. The control defines a coordinate system on that plane: on Fanuc, `G68.2` (tilted plane) and `G53.1` (orient the tool perpendicular to it); on Siemens, `CYCLE800`; on Heidenhain, `PLANE SPATIAL`. That way the plane's dimensions are programmed as if the face were horizontal.

It is the most widely used form of 5-axis: more rigid, easy to verify and enough for prismatic parts with inclined faces.

### Continuous 5-axis and TCP

In **continuous 5-axis** the rotary axes move during the cut (blades, impellers, moulds with deep walls). As the tool tilts, its tip would move if the control did not compensate: the **TCP** function (*Tool Center Point*: `G43.4` on Fanuc, `TRAORI` on Siemens, `M128` or `FUNCTION TCPM` on Heidenhain) recalculates the linear axes so the tip follows the programmed path whatever the orientation.

These programs always come from CAM, and simulation with the real machine model (head, table, fixtures) is mandatory: collisions appear where a 3-axis program would never reach.

### Why it pays off

- **Fewer setups**: less setup time and less accumulated error between faces.
- **Shorter tools**: tilting the tool reaches deep areas without lengthening it. The deflection of an overhanging tool grows with the **cube** of its length: cutting it by a third leaves less than a third of the deflection.
- **Better cutting** with ball-nose cutters: tilting a few degrees avoids cutting with the centre of the cutter, where the cutting speed is almost zero.

### Risks

- Collisions of the head or the toolholder with the part and the fixtures.
- **Singularities**: orientations in which a rotary axis would have to swing 180° suddenly (for example, an almost vertical tool on an A + C table).
- Kinematic errors: the control must know the centres of rotation precisely; they are calibrated periodically.

### Check yourself

```widget
exercise
question: Thanks to 3+2 you can shorten a cutter's stick-out from 60 to 40 mm. Deflection is proportional to L³. What percentage of the original deflection is left?
answer: 29.6
tolerance: 2
unit: %
hint: Calculate (40 / 60)³.
solution: (40 / 60)³ = 0.296: 29.6 % of the deflection is left, less than a third.
```

```widget
exercise
question: A prismatic part needs 5 faces machined. On 3 axes each face needs a setup; on 5 axes, a single setup covers all five. If each extra setup costs 12 minutes, how many minutes of setup do you save per part?
answer: 48
tolerance: 0
unit: min
hint: Compare 5 setups with 1.
solution: (5 − 1) · 12 = 48 minutes per part.
```
