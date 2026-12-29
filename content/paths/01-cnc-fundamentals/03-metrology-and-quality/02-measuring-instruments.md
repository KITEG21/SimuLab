---
slug: measuring-instruments
title: Measuring instruments
summary: Caliper, micrometer, dial indicator and the 10:1 rule.
order: 2
minutes: 10
---

## Measure well before you correct

### Common shop-floor instruments

| Instrument | Typical resolution | Use |
| --- | --- | --- |
| Caliper (vernier) | 0.02–0.01 mm | Quick outside, inside and depth measurements |
| Micrometer | 0.01–0.001 mm | Diameters and thicknesses with tight tolerances |
| Dial indicator | 0.01–0.001 mm | Relative deviations, centring, flatness |
| Go/no-go gauges | — | Fast checks in series production |
| Coordinate measuring machine (CMM) | ≈ 0.001 mm | Full geometry and geometric tolerances |

### The 10:1 rule

As a rule of thumb, the resolution of the instrument should be at least **ten times smaller than the tolerance** being checked. For `25 ±0.02` (0.04 mm of tolerance) you need an instrument of 0.004 mm or better: a 0.001 mm micrometer, not a 0.01 mm caliper.

### Sources of error

- **Temperature**: the reference is 20 °C (ISO 1). A 100 mm steel part grows about 11 µm for every 10 °C.
- **Measuring force and operator**: two people can measure differently. **Gauge R&R** studies quantify the repeatability and reproducibility of the measuring system.
- **Calibration**: instruments are checked periodically against traceable standards.

### Resolution is not accuracy

A digital caliper that shows 0.01 mm may have an error of ±0.02 mm. The display tells you how many decimals it shows, not how many are true.

### Check yourself

```widget
exercise
question: A dimension is 40 ±0.05 mm. Under the 10:1 rule, what is the coarsest resolution (in mm) the instrument may have?
answer: 0.01
tolerance: 0
unit: mm
hint: Total tolerance = 0.10 mm; divide by 10.
solution: 0.10 / 10 = 0.01 mm: a 0.01 mm caliper or a micrometer will do.
```

```widget
exercise
question: You measure a 200 mm steel shaft at 28 °C. How many µm longer is it than at 20 °C? (α = 11.5 µm/m·K)
answer: 18.4
tolerance: 3
unit: µm
hint: ΔL = α · L · ΔT, with L in metres.
solution: 11.5 · 0.2 · 8 = 18.4 µm.
```
