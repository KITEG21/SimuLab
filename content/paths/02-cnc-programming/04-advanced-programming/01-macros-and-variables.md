---
slug: macros-and-variables
title: Macros and variables
summary: Variables, operations, jumps and loops in Fanuc Custom Macro B; a parametric bolt circle.
order: 1
minutes: 20
---

## Programs that calculate

An ordinary program has every value written out. A **parametric program** (macro) calculates them: the same code serves a whole family of parts by changing a few values. On Fanuc it is called *Custom Macro B*; Siemens solves it with R variables and user parameters, and Heidenhain with Q parameters. Here we use the Fanuc syntax, the most widespread on the shop floor.

### Variables

| Range | Type | Lifetime |
| --- | --- | --- |
| `#1`–`#33` | Local | Only inside the macro that receives them |
| `#100`–`#199` | Common | Cleared when the control is switched off |
| `#500`–`#999` | Retained common | Kept when the control is switched off |
| `#1000` and up | System | Positions, offsets, alarms, control state |

A variable with no value is **empty**, which is not the same as zero. Values can be expressions in square brackets: `G01 X[#24 + 10] F#9`.

### Operations and functions

`+ − * /`, `SIN[ ]`, `COS[ ]`, `TAN[ ]`, `ATAN[ ]`, `SQRT[ ]`, `ABS[ ]`, `ROUND[ ]`, `FIX[ ]` (truncates) and `FUP[ ]` (rounds up). Angles are in **degrees**. Square brackets group; round brackets are still comments.

### Jumps and loops

```gcode
IF [#1 GT 10.] GOTO 100      (conditional jump to N100)
IF [#2 EQ 0] THEN #3 = 1     (conditional assignment)
WHILE [#30 LT #11] DO 1      (loop while the condition holds)
  ...
END 1
```

Comparators: `EQ` (equal), `NE` (not equal), `GT` (greater than), `GE` (greater or equal), `LT` (less than) and `LE` (less or equal).

### Calling a macro with arguments

`G65 P9010 X50. Y40. R30. H6. A0` calls program O9010 and passes it arguments: each letter is loaded into a fixed local variable. The most used ones:

| Letter | Variable | Letter | Variable |
| --- | --- | --- | --- |
| A | #1 | H | #11 |
| B | #2 | R | #18 |
| C | #3 | X | #24 |
| D | #7 | Y | #25 |
| F | #9 | Z | #26 |

### Example: bolt circle

```gcode
O9010 (BOLT CIRCLE)
(X=#24 Y=#25 CENTRE, R=#18 RADIUS, H=#11 HOLES, A=#1 START ANGLE)
#30 = 0
WHILE [#30 LT #11] DO 1
  #31 = #1 + #30 * 360 / #11
  X[#24 + #18 * COS[#31]] Y[#25 + #18 * SIN[#31]]
  #30 = #30 + 1
END 1
M99
```

The main program sets up the canned cycle and calls the macro:

```gcode
G90 G99 G81 Z-10. R2. F120. L0   (cycle set up, no drilling yet)
G65 P9010 X50. Y40. R30. H6. A0
G80
```

`L0` (or `K0`, depending on the control) leaves the cycle active without drilling in that block; each X Y position the macro writes drills a hole. For six holes at 60° you change `H6`; for a larger circle, `R`. The program stays untouched.

### Safety with macros

- Check the arguments at the start: `IF [#11 LE 0] GOTO 900` with `N900 #3000 = 1 (H MISSING)` raises a clear alarm instead of an unexpected move.
- System variables that write offsets or positions are powerful and dangerous: document which ones each macro uses.
- A macro is verified like any other program: simulation, dry run and first part.

### Check yourself

```widget
exercise
question: With the call G65 P9010 X50. Y40. R30. H6. A0, what is the X coordinate of the second hole (#30 = 1)?
answer: 65
tolerance: 0
unit: mm
hint: #31 = 0 + 1 · 360 / 6 = 60°. X = #24 + #18 · COS[#31].
solution: X = 50 + 30 · cos 60° = 50 + 15 = 65.
```

```widget
exercise
question: A WHILE [#5 LE 12.] DO 1 loop starts with #5 = 0 and adds 1.5 on each pass. How many times does the loop body run?
answer: 9
tolerance: 0
unit: passes
hint: It runs with #5 = 0, 1.5, 3, … while #5 ≤ 12.
solution: Values 0, 1.5, 3, 4.5, 6, 7.5, 9, 10.5 and 12: nine passes. At 13.5 the condition no longer holds.
```
