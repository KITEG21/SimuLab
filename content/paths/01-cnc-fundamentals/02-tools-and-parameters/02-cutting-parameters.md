---
slug: cutting-parameters
title: Cutting parameters
summary: Cutting speed, feed, depth and the trade-off between speed and tool life.
order: 2
minutes: 16
---

## The parameters you choose

### Cutting speed (Vc)

The relative speed between the edge and the material, in **m/min**. It depends on the workpiece material and on the tool material; the manufacturer gives it in the catalogue as a range.

### Feed (f, fz)

In turning and drilling it is given per revolution (**f**, mm/rev). In milling, per tooth (**fz**, mm/tooth). The feed sets the chip thickness: too little rubs and wears the edge; too much breaks it.

### Depth and width of cut (ap, ae)

**ap** is the axial depth and **ae** the radial width. More material per pass increases productivity, but also the force, the required power and the vibration.

### Reference formulas

```text
n (rpm)    = 1000 · Vc / (π · D)
F (mm/min) = n · fz · z        (milling)
F (mm/min) = n · f             (turning and drilling)
Q (cm³/min) = ap · ae · F / 1000   (chip volume in milling)
```

In milling `D` is the diameter of the cutter; in turning, the diameter of the part at that point.

### Example

A Ø10 mm, 4-flute carbide end mill in steel, Vc = 180 m/min, fz = 0.05 mm:

```text
n = 1000 · 180 / (π · 10) ≈ 5730 rpm
F = 5730 · 0.05 · 4 ≈ 1146 mm/min
```

If the machine only reaches 5000 rpm, the real speed drops to π · 10 · 5000 / 1000 ≈ 157 m/min.

### Turning example

Turning a Ø50 mm steel shaft with a carbide insert, Vc = 200 m/min and f = 0.25 mm/rev along 120 mm:

```text
n = 1000 · 200 / (π · 50) ≈ 1273 rpm
F = n · f = 1273 · 0.25 ≈ 318 mm/min
t = 120 / 318 ≈ 0.38 min ≈ 23 s
```

### Feed and roughness

The feed leaves grooves on the surface. In turning, the nose geometry gives a theoretical roughness:

```text
Rt (µm) ≈ f² / (8 · rε) · 1000       peak-to-valley height (f in mm/rev, rε in mm)
Ra (µm) ≈ f² / (32 · rε) · 1000      average roughness, roughly Rt / 4
```

With f = 0.2 mm/rev and rε = 0.8 mm: Rt ≈ 6.3 µm and Ra ≈ 1.6 µm. In practice the measured Ra is somewhat higher because of vibration and built-up edge. What matters is the shape: **doubling the feed quadruples the roughness**. That is why the finish (the Ra value on the drawing) puts a ceiling on the feed.

### Check yourself

```widget
exercise
question: Calculate the rpm for a Ø12 mm end mill with Vc = 150 m/min.
answer: 3979
tolerance: 1
unit: rpm
hint: n = 1000 · Vc / (π · D). Do not forget π.
solution: n = 1000 · 150 / (π · 12) ≈ 3979 rpm.
```

```widget
exercise
question: That end mill has 4 flutes and runs with fz = 0.06 mm. What table feed F do you program? Use 3979 rpm.
answer: 955
tolerance: 1
unit: mm/min
hint: F = n · fz · z.
solution: F = 3979 · 0.06 · 4 ≈ 955 mm/min.
```

```widget
exercise
question: If f = 0.2 mm/rev gives Ra = 1.6 µm, what Ra do you expect with f = 0.3 mm/rev?
answer: 3.6
tolerance: 3
unit: µm
hint: Ra grows with the square of the feed: multiply by (0.3 / 0.2)².
solution: 1.6 · (0.3 / 0.2)² = 1.6 · 2.25 = 3.6 µm.
```

### Climb and conventional milling

- **Climb milling**: the cutter rotates in the same direction the part feeds; the chip starts thick and ends thin. It gives a better finish and longer tool life, and it is the norm on CNC (backlash-free ball screws). With a clockwise spindle (M03), G41 compensation produces climb milling.
- **Conventional milling**: the chip starts thin and the edge rubs before it cuts. It is kept for surfaces with hard scale or machines with backlash.

```widget
diagram
climb-conventional
```

### Try it

Change the tool material, the workpiece material, the diameter and the number of teeth. Watch how the speed is capped if you exceed the machine's rpm.

```widget
cutting-calculator
```

### Speed, tool life and finish

In the **virtual plant** you choose, for each batch, the cutting speed and the feed between 70 % and 130 % of the catalogue nominal values. On the machine screen you will see the part program with the S and F that result from your choice. The model applies what you have seen in this lesson:

- Cutting time is proportional to 1 / (Vc · f). The OEE **ideal cycle** matches both at 130 %; with both at 100 % the maximum performance is around 69 %.
- Wear per part grows with **Vc³** and only linearly with **f** (extended Taylor): raising the speed from 100 to 130 % multiplies wear by 2.2; raising the feed by the same amount, by 1.3.
- Roughness grows with **f²**. With the feed at 130 % the drawing's Ra 3.2 µm is exceeded and parts are rejected for finish; at 115 % it is not yet.
- Each tool has its own life (±25 % spread): the part counter is a guide, but the vibration is what tells you when to change it.

Finding the combination of speed, feed and change point is exactly the problem process engineers solve.

> The calculator values are a guide. On a real machine you start from the tool catalogue and adjust for rigidity, workholding and coolant.
