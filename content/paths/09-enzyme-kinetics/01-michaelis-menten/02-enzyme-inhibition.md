---
slug: enzyme-inhibition
title: Enzyme inhibition
summary: Competitive versus non-competitive.
order: 2
minutes: 8
---

## Two ways of slowing an enzyme down

| Type | Binds to | Apparent effect |
| --- | --- | --- |
| **Competitive** | the active site | Km ↑, Vmax unchanged |
| **Non-competitive** | another site | Vmax ↓, Km unchanged |

### Check it

1. With a competitive inhibitor, raise [S] to 400 µM: the rate almost recovers Vmax.
2. With a non-competitive inhibitor, repeat: the rate never reaches the original Vmax.

The factor behind both effects is `1 + [I]/Ki`: with [I] = Ki, the apparent Km (competitive) or the apparent Vmax (pure non-competitive) change by a factor of 2.

There is also **uncompetitive** inhibition (the inhibitor only binds to the enzyme-substrate complex and lowers both Km and Vmax) and **mixed** inhibition; the simulator shows the two extreme cases.

Many drugs are competitive inhibitors: statins, for example, compete with the natural substrate of HMG-CoA reductase, the key enzyme in cholesterol synthesis.

```widget
exercise
question: Km = 20 µM. With a competitive inhibitor of Ki = 10 µM at [I] = 30 µM, what is the apparent Km?
answer: 80
tolerance: 0
unit: µM
hint: Apparent Km = Km · (1 + [I]/Ki).
solution: 20 · (1 + 30/10) = 80 µM.
```
