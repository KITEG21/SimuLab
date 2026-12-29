---
slug: from-drawing-to-program
title: From drawing to program
summary: Read a simple drawing, order the operations and write the complete program.
order: 3
minutes: 20
---

## A method so you do not start with G-code

Writing a program starts long before the first line. Always follow the same order:

1. **Read the whole drawing.** Dimensions, tolerances, finishes, material and quantity. Mark what is critical.
2. **Choose the work zero.** A point that is easy to probe and that the drawing dimensions start from: if the drawing is dimensioned from the lower-left corner, the zero goes there. That way you do not have to recalculate dimensions (and you do not make mistakes doing it).
3. **Order the operations.** First what removes the most material, then what needs precision; group by tool to reduce changes.
4. **Choose tools and parameters.** Diameter, type, Vc and feed from the catalogue; calculate S and F.
5. **Calculate the coordinates** of each point of the toolpath and write them down in a table.
6. **Write the program** with the usual structure: safety header, one section per tool and an ending.
7. **Verify**: simulation, dry run and first article.

### Process sheet

A simple table avoids omissions and serves as documentation for the operator:

| Op. | Tool | Operation | S (rpm) | F (mm/min) | Depth |
| --- | --- | --- | --- | --- | --- |
| 10 | T1 Ø6 centre-cutting end mill | Perimeter slot | 4000 | 600 | Z−2 |
| 20 | T2 Ø6.8 drill | Two holes | 1800 | 150 | Z−12 |

### The drawing

An **80 × 50 mm** plate, work zero at the lower-left corner of the top face (Z0):

- **Op. 10**: a 2 mm deep slot that follows the outline of the plate: from X0 Y0 to X80 Y0, up to Y42, rounds the top-right corner with **R8** to X72 Y50, goes to X8 Y50, rounds the top-left corner with **R8** to X0 Y42 and returns to X0 Y0. The cutter is centre-cutting, so it can plunge vertically at X0 Y0 (at F200).
- **Op. 20**: two holes with their bottom at Z−12 at **X20 Y25** and **X60 Y25**, with G81 and an R plane at 2 mm.

### Program the complete plate

Write the program with both tool changes. The viewer does not simulate radius compensation, so the cutter follows the drawing line exactly (which is what you want in a slot). Remember:

- G43 with its H after **every** tool change, before moving down in Z.
- Arcs with G02 or G03 depending on the direction you cut the contour in.
- Cancel the cycle with G80 and retract before the second change.

```widget
gcode-viewer
@objective toolpath
%
O2001 (PLATE 80X50)
G21 G17 G40 G49 G80 G90
(OP 10 - T1 END MILL D6 SLOT)
@solution
%
O2001 (PLATE 80X50)
G21 G17 G40 G49 G80 G90
(OP 10 - T1 END MILL D6 SLOT)
T1 M06
G54
S4000 M03
G00 X0 Y0
G43 H1 Z50.
G00 Z2.
G01 Z-2. F200.
G01 X80. F600.
G01 Y42.
G03 X72. Y50. R8.
G01 X8.
G03 X0 Y42. R8.
G01 Y0
G00 Z50.
(OP 20 - T2 DRILL D6.8)
T2 M06
S1800 M03
G00 X20. Y25.
G43 H2 Z50.
G99 G81 X20. Y25. Z-12. R2. F150.
X60.
G80
G00 Z50.
M05
G91 G28 Z0.
G90
M30
%
```

### Typical mistakes when going from drawing to program

- **Chained dimensions added up wrongly.** If the drawing dimensions from hole to hole, add up from the zero before writing; or use G91 only for that stretch and return to G90.
- **Arc in the wrong direction.** Trace the contour on the drawing with your finger: if you turn counterclockwise at the corner, seen from above, it is G03.
- **Forgetting the second tool's offset.** The first G43 does not work for T2.
- **Depth with the wrong sign.** With the zero on the top face, everything inside the material is negative Z.

> On a real part you would add coolant (M08/M09), tangential lead-in and lead-out on the contours and, if the contour is outside, G41 compensation with a linear lead-in outside the part.
