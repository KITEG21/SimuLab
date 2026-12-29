---
slug: oee-and-wms-in-action
title: OEE and WMS in action
summary: Why late picking ruins availability.
order: 3
minutes: 12
---

## From the warehouse to OEE

Create a large order (for example **60 units** of the aluminium bracket), release it on the mill and raise the speed: the line only has material for about 25 parts.

1. The machine consumes the line material and stops: state **No material**.
2. The stop counts as non-operating time and **lowers availability**.
3. Click **Request material** in the Operator view, then **Pick and deliver** in the Warehouse view (or do a manual *Pick to line* in WMS), and watch it resume.
4. Compare the OEE before and after in the **Supervisor** view.

### Formula

```text
Availability = time operating / (time operating + stops)   (over the time with an order assigned)
Performance  = (ideal cycle × parts) / time operating
Quality      = good parts / total parts
OEE          = Availability × Performance × Quality
```

### Strategies

- **Reorder point**: order before reaching zero.
- **Picking batches** sized to the order's consumption.
- **Maintenance**: breakdowns also take away availability.

A good OEE often starts in the warehouse, not at the machine.

### Check yourself

```widget
exercise
question: A station has operated for 1400 s and has been stopped with no material for 350 s while it had the order assigned. What is its availability? (in %)
answer: 80
tolerance: 0
unit: %
hint: Availability = time operating / (operating + stops).
solution: 1400 / 1750 = 80 %.
```
