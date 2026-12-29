---
slug: mes-orders-and-stations
title: MES: orders and stations
summary: Create, release and follow a work order.
order: 2
minutes: 10
---

## From plan to execution

A **work order (WO)** states which product, how many units and on which station. Its lifecycle is *Planned → In progress → Completed*.

### Practise

1. Click **Start**.
2. In the **Supervisor** view, release order `WO-001` on the mill.
3. Watch the progress, the good parts and the scrap.

```widget
simulator
dms-platform
```

### What to look for

- Each part consumes material from the **line**, not from the warehouse.
- An order completes when it reaches the target number of *good* parts: scrap forces you to make more.
- A station only handles one order at a time.

### Check yourself

```widget
exercise
question: An order asks for 40 good parts and the process has 5 % scrap. Roughly how many parts will have to be made? (round up)
answer: 43
tolerance: 0
unit: parts
hint: Good = made · 0.95. Solve for the parts made.
solution: 40 / 0.95 ≈ 42.1 → 43 parts.
```
