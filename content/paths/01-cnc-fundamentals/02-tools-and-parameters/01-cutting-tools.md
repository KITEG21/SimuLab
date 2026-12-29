---
slug: cutting-tools
title: Cutting tools
summary: Materials, geometries, coatings and wear.
order: 1
minutes: 9
---

## The right tool

The tool determines surface quality, productivity and cost per part. Two materials dominate machining:

### High-speed steel (HSS)

Tough and inexpensive. It is used for drills, taps and low-speed work. It loses hardness above roughly 550–600 °C, so it only tolerates low cutting speeds.

### Carbide (tungsten carbide)

Much harder and more heat resistant: it tolerates cutting speeds several times higher than HSS. It is more brittle under impacts and vibration, so it needs a rigid machine and rigid workholding. It is the usual material for inserts and modern solid end mills.

### Geometry and coatings

- **Number of flutes**: more flutes allow more feed per minute but leave less room for the chip. Aluminium uses 2–3 flutes; steel, 4 or more.
- **Helix angle**: helps evacuate the chip and softens the edge entry.
- **Coatings** (TiN, TiAlN, AlCrN, DLC): reduce friction and wear. TiAlN works well on steel when cutting dry; DLC on aluminium.
- **Nose radius**: a larger radius improves the finish and the strength of the edge, but increases the forces and the tendency to vibrate.

### Wear and tool life

The edge wears through abrasion, adhesion (built-up edge), diffusion at high temperature and chipping. The signs of wear are **more vibration and noise, more spindle load, more temperature, a worse finish and sizes that drift**.

Tool life depends above all on the cutting speed. **Taylor's equation** sums it up:

```text
Vc · Tⁿ = C
```

where `T` is the life in minutes and `n` is roughly 0.1–0.15 for HSS and 0.2–0.3 for carbide. With n = 0.25, raising Vc by 20 % halves the life (1.2⁻⁴ ≈ 0.48).

The **extended** form includes the feed: `Vc · Tⁿ · fᵃ = C`, with `a` around 0.5. Since `a` is less than 1, raising the feed consumes much less life than raising the speed: that is why the shop-floor rule is *raise the feed first, then the speed*.

### Tool life is not a fixed number

Two inserts from the same batch do not last the same: the workpiece material varies, the clamping vibrates differently, the edge has micro-defects. The typical spread is ±20–50 % around the average life. That is why changing tools "every N parts" forces you either to stop short (wasting useful life) or to risk breakage, and plants that can afford it monitor the **load and vibration** of each tool.

```widget
exercise
question: With carbide (n = 0.25) you lower Vc by 10 %. How long does the tool last now compared with before? Answer in %.
answer: 152
tolerance: 3
unit: %
hint: T ∝ Vc^(−1/n) = Vc⁻⁴. Calculate 0.9⁻⁴.
solution: 0.9⁻⁴ ≈ 1.52: the tool lasts 52 % longer (152 % of the original life).
```
