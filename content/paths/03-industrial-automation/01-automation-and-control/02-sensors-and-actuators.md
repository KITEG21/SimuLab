---
slug: sensors-and-actuators
title: Sensors and actuators
summary: From the physical world to a signal, and from a signal to motion.
order: 2
minutes: 7
---

## Sensing and acting

### Discrete sensors

They deliver an on/off state:

- **Inductive**: detect metal without contact at a few millimetres.
- **Capacitive**: detect almost any material, including liquids and plastics.
- **Photoelectric**: through-beam, retro-reflective or diffuse; longer distances.
- **Limit switches**: mechanical contact, robust and simple.

They are the basis of interlocks and part detection.

### Analogue sensors

They deliver a continuous value: temperature, pressure, flow, vibration. The most common signal is **4–20 mA**: 4 mA is the bottom of the scale and 20 mA the top, so 0 mA gives away a broken wire. A 0–10 bar transmitter reading 12 mA indicates 5 bar.

```widget
exercise
question: A 0–150 °C temperature transmitter (4–20 mA) reads 10 mA. What temperature does it indicate?
answer: 56.25
tolerance: 1
unit: °C
hint: Value = (I − 4) / 16 · range.
solution: (10 − 4) / 16 · 150 = 56.25 °C.
```

### Position measurement

**Encoders** (rotary, on the motors) and **linear scales** (on the axes) tell the CNC where each axis is. Scales measure the real position of the table and remove the ball screw errors.

### Actuators

- **Servo motors** with their drive: controlled axis motion.
- **Variable frequency drives**: speed of induction motors (pumps, conveyors).
- **Contactors**: switch a motor's power from a PLC output.
- **Pneumatic or hydraulic cylinders and valves**: clamps, doors, ejectors.

### From sensor to decision

Increasing spindle vibration can indicate a worn tool. In the virtual plant you will see vibration, load and temperature rise with wear before the tool breaks: they are signals for deciding *before* the stop.
