---
slug: ladder-logic
title: Ladder logic
summary: Contacts, coils, series and parallel, and the latched start-stop circuit.
order: 4
minutes: 18
---

## The electricians' language

The **ladder diagram** (LD) was created so that the technicians who wired relay panels could program a PLC without learning a new language. It reads like an electrical schematic: two vertical rails (the left one "supplies current") and horizontal rungs between them. Each rung calculates a condition and writes it to a variable.

### The three basic symbols

| Symbol | Name | What it does |
| --- | --- | --- |
| `–\| \|–` | Normally open (NO) contact | Lets current through if its variable is 1 |
| `–\|/\|–` | Normally closed (NC) contact | Lets current through if its variable is 0 |
| `–( )–` | Coil | Writes 1 to its variable if current reaches it; 0 if not |

Watch out: "open" and "closed" describe the contact **in the program**, not the physical button. An NC contact is not an NC button: it is an "if it is 0" condition.

### Series is AND, parallel is OR

- Two contacts **in series**: current only passes if both let it through → logical **AND**.
- Two contacts **in parallel** (two branches): it is enough for one to let it through → logical **OR**.

Any combinational condition is written this way. "The spindle may turn if the door is closed **and** a part is present **and** (start is pressed **or** it was already turning)".

### The start-stop circuit

It is the most famous rung in automation. A start button is **momentary**: it is 1 while you press it and 0 when you release it. If the motor coil depended only on it, the motor would stop on release. The solution is the **latch** (or seal-in): a contact of the motor itself in parallel with start.

```widget
diagram
ladder-start-stop
```

Read it in order:

1. When START is pressed, the upper branch lets current through, STOP (NC) lets it through because it is 0, the door is closed: **MOTOR = 1**.
2. When START is released, the lower branch still lets current through because MOTOR is already 1: the motor **stays on**.
3. When STOP is pressed (it is 1), its NC contact opens and cuts the whole rung: MOTOR = 0. On release, neither branch lets current through (neither START nor MOTOR is 1): the motor stays off.

If START and STOP are pressed at the same time, STOP wins because it is in series with everything. That is what you want: **stopping has priority**.

### Try it

The simulator runs this program on a PLC with a real scan cycle. Start, release, open the door and wait for the coolant pump. Then load the faulty scenarios: each one reproduces a typical commissioning mistake.

```widget
simulator
plc-ladder
```

### From the physical button to the contact

On a real machine the stop button is wired **normally closed**: the PLC input is 1 at rest and 0 when pressed. That way, if the wire breaks, the input drops to 0 and the machine stops (fail-safe). In the program an **NO** contact of that input is then used. The simulator uses the teaching convention "pressed = 1" so the diagram is easier to read; what matters is that the logic stops the motor when STOP is pressed **and** when the wire fails.

Remember too what you saw in the first lesson: the emergency stop and door interlocks of a real machine do not depend on this program, but on a safety circuit or safety PLC. What you see here is the functional logic.

### Check yourself

```widget
exercise
question: A PLC has an 8 ms scan cycle and the input has no filter. What is the minimum length of a pulse for the PLC to read it reliably?
answer: 8
tolerance: 0
unit: ms
hint: Inputs are only read once per cycle. Which pulse cannot "fall" between two reads?
solution: The pulse must last at least a full cycle (8 ms); a shorter one can start right after a read and end before the next one.
```

```widget
exercise
question: In the start-stop rung, the motor is running and START and STOP are pressed at the same time. What value will MOTOR have after the cycle? (1 or 0)
answer: 0
tolerance: 0
unit: 
hint: STOP is in series with both parallel branches.
solution: 0: STOP's NC contact opens and cuts the whole rung, whether the current comes through START or through the latch. Stopping has priority.
```
