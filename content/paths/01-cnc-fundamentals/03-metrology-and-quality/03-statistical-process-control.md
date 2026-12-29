---
slug: statistical-process-control
title: First article and statistical control
summary: Cp, Cpk and how to tell that the process is drifting.
order: 3
minutes: 13
---

## From the first article to series production

### First article inspection

Before releasing the series, the first part is measured **completely** against the drawing. If anything is out, it is corrected (tool offset, work offset, program) and measured again. Only then does production start.

### Variation and capability

No process is perfectly repeatable: the measurements spread around a mean μ with a standard deviation σ. Two indices compare that variation with the tolerance:

```text
Cp  = (USL − LSL) / (6σ)
Cpk = min(USL − μ, μ − LSL) / (3σ)
```

- **Cp** measures whether the process *fits* within the tolerance.
- **Cpk** also measures whether it is *centred*. A high Cp with a low Cpk means a narrow process shifted towards one limit.
- A common acceptance value in automotive is **Cpk ≥ 1.33**.

### Worked example

Dimension 30 ±0.03 mm. The process has a mean of 30.012 mm and σ = 0.004 mm.

```text
Cp  = 0.06 / (6 · 0.004)              = 2.50
Cpk = min(30.03 − 30.012, 30.012 − 29.97) / (3 · 0.004)
    = min(0.018, 0.042) / 0.012        = 1.50
```

The process is very narrow (Cp 2.5) but shifted towards the upper limit. Correcting the wear offset by −0.012 mm brings the mean back to nominal and Cpk rises to 2.5.

```widget
exercise
question: Dimension 20 ±0.02 mm, σ = 0.005 mm, mean 20.010 mm. What is Cpk?
answer: 0.67
tolerance: 2
unit: 
hint: Cpk = min(USL − μ, μ − LSL) / 3σ.
solution: min(0.010, 0.030) / 0.015 ≈ 0.67: the process will make out-of-tolerance parts.
```

### Drift caused by tool wear

Wear does not suddenly increase the spread: it **shifts the mean**. In outside turning the diameter grows little by little as the edge wears, until it leaves the tolerance. The typical responses are:

1. Adjust the tool's **wear offset** on the control.
2. Change the tool before the end of its life (by part count or by monitoring load and vibration).

### In the virtual plant

The **quality drift** profile reproduces this effect: scrap grows with wear. Spindle vibration is your leading indicator; changing the tool in time costs a few seconds of availability and saves many bad parts.
