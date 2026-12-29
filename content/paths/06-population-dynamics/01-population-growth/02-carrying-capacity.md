---
slug: carrying-capacity
title: Carrying capacity and oscillations
summary: When r is too large the system does not settle.
order: 2
minutes: 8
---

## K and r: two parameters, two effects

- **K** sets the value the population tends towards.
- **r** determines how fast it grows.

### Predict before you simulate

1. Double K: does the time to reach equilibrium change? And the final value?
2. Lower N₀ to 1: how many generations does the start-up phase take?
3. Raise r above 1: what happens to the curve around K?

In the discrete model the population approaches K without oscillating if r < 1; with 1 < r < 2 it overshoots K and oscillates with damping; above 2 it alternates between two values and, from r ≈ 2.57, the behaviour becomes chaotic: small differences in N₀ give completely different trajectories. You can explore this with the simulator (r goes up to 3) and the “Chaos” scenario. In real populations, reproduction delays produce similar effects.

Growth per generation (`r · N · (1 − N/K)`) is largest when N = K/2: that is the inflection point of the S-curve. It is the principle behind the "maximum sustainable yield" in fisheries: harvest exactly what grows while the population is at K/2.

```widget
exercise
question: With r = 0.5 and K = 1000, how much does the population grow in one generation if N = 500?
answer: 125
tolerance: 0
unit: individuals
hint: ΔN = r · N · (1 − N/K).
solution: 0.5 · 500 · (1 − 0.5) = 125. It is the largest possible growth with that r and K.
```
