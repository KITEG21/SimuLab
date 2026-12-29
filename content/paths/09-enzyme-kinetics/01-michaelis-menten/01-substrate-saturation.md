---
slug: substrate-saturation
title: Substrate saturation
summary: Vmax, Km and the hyperbolic curve.
order: 1
minutes: 8
---

## The equation

```text
v = Vmax · [S] / (Km + [S])
```

- **Vmax**: the rate when every enzyme is occupied.
- **Km**: the substrate concentration at which `v = Vmax / 2`. A low Km means high affinity.

### Reading the curve

- With little substrate ([S] much smaller than Km), the rate is almost proportional to [S]: there are plenty of free enzymes.
- With a lot of substrate ([S] much larger than Km), almost every enzyme is occupied and the rate approaches Vmax: adding substrate barely changes anything.
- Km is used to compare enzymes: hexokinase has a Km for glucose of ~0.1 mM and liver glucokinase of ~10 mM, which is why the latter only works at full speed after a meal.

### Practise

Set the inhibitor type to *No inhibitor*, put [S] = Km and check that the rate is half of Vmax.

```widget
simulator
enzyme-kinetics
```

### Check yourself

```widget
exercise
question: With Vmax = 120 µmol/min and Km = 30 µM, what is the rate at [S] = 90 µM?
answer: 90
tolerance: 0
unit: µmol/min
hint: v = Vmax · [S] / (Km + [S]).
solution: 120 · 90 / (30 + 90) = 90 µmol/min.
```
