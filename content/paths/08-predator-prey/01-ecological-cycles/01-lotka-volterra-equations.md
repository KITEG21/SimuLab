---
slug: lotka-volterra-equations
title: The Lotka–Volterra equations
summary: A model of two coupled populations.
order: 1
minutes: 8
---

## The model

```text
dx/dt = α·x − β·x·y      (prey)
dy/dt = δ·x·y − γ·y      (predators)
```

- **α**: birth rate of the prey without predators.
- **β**: effectiveness of predation.
- **δ**: birth rate of predators per encounter with a prey. The ratio δ/β is the conversion efficiency: how many new predators each eaten prey yields.
- **γ**: death rate of the predators without food.

### Equilibrium

Both populations stay constant when `x* = γ/δ` and `y* = α/β`. Notice the crossover: the **prey** equilibrium depends only on **predator** parameters (γ, δ) and vice versa.

### Where it comes from

Each term reads simply: `α·x` are the prey being born; `β·x·y`, the ones eaten (proportional to the encounters between the two species); `δ·x·y`, the predators born thanks to that food; and `γ·y`, the ones that die. The model was proposed by Lotka (1925) and Volterra (1926), the latter to explain fish catches in the Adriatic after the First World War.

```widget
exercise
question: With γ = 0.6 and δ = 0.02, how many prey are there at equilibrium?
answer: 30
tolerance: 0
unit: prey
hint: Set the predator equation to zero.
solution: x* = γ / δ = 0.6 / 0.02 = 30.
```

```widget
simulator
predator-prey
```
