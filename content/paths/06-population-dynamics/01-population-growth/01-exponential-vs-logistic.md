---
slug: exponential-vs-logistic
title: Exponential versus logistic
summary: What happens when resources run out.
order: 1
minutes: 8
---

## Two growth models

With no limits, a population grows **exponentially**: `N(t+1) = N(t) · (1 + r)`. With limited resources the **carrying capacity K** appears, and with it the **logistic** model:

```text
N(t+1) = N(t) + r · N(t) · (1 − N(t) / K)
```

The factor `(1 − N/K)` slows growth as the population approaches K: when N is small it is almost 1 and growth is practically exponential; when N approaches K it tends to 0 and the population levels off.

### Why it matters

Exponential growth describes a bacterial colony freshly seeded on a plate or an invasive species with no competitors well, but only for a while: sooner or later food, space or waste limit the growth. The carrying capacity K sums up all those limits in a single number.

A detail that often surprises: in the exponential model with r = 0.1 a population doubles roughly every 7 generations (1.1⁷ ≈ 1.95). That is why the curves look flat at first and then "explode".

```widget
exercise
question: A population of 200 individuals grows exponentially with r = 0.1. How many will there be after 3 generations?
answer: 266.2
tolerance: 1
unit: individuals
hint: N(t) = N₀ · (1 + r)ᵗ.
solution: 200 · 1.1³ = 200 · 1.331 = 266.2.
```

### Experiment

Use the controls and answer: when do the two curves part ways? What value does the logistic population reach?

```widget
simulator
population-dynamics
```
