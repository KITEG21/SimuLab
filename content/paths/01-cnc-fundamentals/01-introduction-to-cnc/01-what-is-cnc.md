---
slug: what-is-cnc
title: What is CNC?
summary: From manual control to computer numerical control.
order: 1
minutes: 5
---

## Computer numerical control

**CNC** (*Computer Numerical Control*) is the system that drives the motion of a machine tool from a program. The operator no longer turns handwheels: the program defines coordinates, speeds and sequences, and the control executes the toolpath with repeatable precision.

### Essential components

- **Control** (Fanuc, Siemens SINUMERIK, Heidenhain…): interprets the program and drives the servo motors.
- **Drives and spindle**: turn the commands into axis motion and rotation of the tool or the part.
- **Measuring system**: encoders on the motors and, on precision machines, linear scales on the axes.
- **Machine tool**: bed, guideways, ball screws, table, tool changer.
- **CNC program**: instructions (usually ISO G-code) that describe the process.

### CAD, CAM and CNC

1. **CAD** designs the part in 2D or 3D.
2. **CAM** calculates the toolpaths and generates the program with a *post-processor* specific to the control.
3. **CNC** runs the program on the machine.

### Advantages and the catch

Repeatability, tight tolerances, flexible production and process traceability. The catch is that a programming or setup mistake is repeated with the same precision: that is why checking the program beforehand is mandatory.

> Every machine on this platform is virtual. The parameters are for teaching and do not replace manufacturer data or official training.
