---
slug: verification-and-simulation
title: Verification and the first cut
summary: Simulation, dry run, single block and first article.
order: 2
minutes: 7
---

## Verifying is not optional

### Graphic simulation

The CAM system or the control itself shows the toolpath and the material removed. Look for collisions with the clamping, moves outside the part, rapid entries and excessive depths.

### Dry run

The control replaces the programmed feeds with an adjustable test feed. It is usually combined with shifting the Z zero upwards, so that the program runs **in the air** and you can check the order of operations and the offsets without cutting. It does not replace a full simulation.

### Single block and overrides

On the first real run you switch on **single block** (the control runs one line and waits for you to press Cycle Start) and lower the rapid and feed *overrides*. Keep your hand near the feed hold or the emergency stop, and your eyes on the distance-to-go the control displays.

### Minimum checklist

- The program version matches the drawing revision.
- Every tool is mounted, measured and has its offset.
- The work zero is stored and checked.
- The toolpath does not collide with the clamping.
- Coolant and chip evacuation are ready.
- First article fully measured before the series.

### In the virtual plant

Each batch has a target number of parts and a planned window. Stops, tool changes and defective parts are recorded and feed into OEE, just as in a factory.
