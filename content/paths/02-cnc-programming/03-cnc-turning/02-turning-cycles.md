---
slug: turning-cycles
title: Turning cycles
summary: Roughing with G71, finishing with G70 and threading with G76.
order: 2
minutes: 11
---

## Let the control share out the passes

Programming every roughing pass by hand is long and error-prone. Lathe canned cycles take **the final profile** and calculate the passes.

### G71: longitudinal roughing

Two-block format on the Fanuc 0i-TF:

```gcode
G00 X42. Z2.        (cycle start point, outside the stock)
G71 U2. R0.5
G71 P10 Q20 U0.4 W0.1 F0.25
N10 G00 X26.
G01 Z0 F0.1
G01 X30. Z-2.
G01 Z-25.
G01 X36. Z-35.
N20 G01 X42.
```

- First block: `U2.` depth of each pass (on the radius) and `R0.5` retract.
- Second block: `P10 Q20` first and last block of the profile; `U0.4 W0.1` finishing stock in X (diameter) and in Z; `F0.25` roughing feed.

```widget
diagram
g71-cycle
```

### G70: finishing

`G70 P10 Q20` follows the same profile with the feeds programmed inside it (here F0.1), usually with another tool and a higher Vc.

### G76: multi-pass threading

A thread is cut in several passes, each finer than the last, with the feed synchronised with the rotation: **F is the thread pitch** (F1.5 for M20×1.5). It is always programmed with **G97** (fixed rpm), because the synchronisation and the entry on each pass require a constant speed.

### G75: grooving

Grooves with pecking in X, useful with parting or grooving tools.

### Recommendations

- Simulate the cycle: a profile that is not monotonic in X (type I) may raise an alarm or leave material.
- Check the finishing stock: too little leaves roughing marks; too much overloads the finishing insert.
- With G96, the G50 limit is not optional.

### Check yourself

```widget
exercise
question: You turn 90 mm with G97 S1500 and G99 F0.2. How many seconds does the pass take?
answer: 18
tolerance: 1
unit: s
hint: F (mm/min) = n · f; t = length / F.
solution: F = 1500 · 0.2 = 300 mm/min; 90 / 300 = 0.3 min = 18 s.
```
