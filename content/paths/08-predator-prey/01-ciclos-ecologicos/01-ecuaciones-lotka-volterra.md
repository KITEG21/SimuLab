---
slug: ecuaciones-lotka-volterra
title: Las ecuaciones de Lotka–Volterra
summary: Un modelo de dos poblaciones acopladas.
order: 1
minutes: 8
---

## El modelo

```text
dx/dt = α·x − β·x·y      (presas)
dy/dt = δ·x·y − γ·y      (depredadores)
```

- **α**: natalidad de las presas sin depredadores.
- **β**: eficacia de la depredación.
- **δ**: tasa de nacimiento de depredadores por encuentro con una presa. El cociente δ/β es la eficiencia de conversión: cuántos depredadores nuevos aporta cada presa comida.
- **γ**: mortalidad de los depredadores sin comida.

### Equilibrio

Ambas poblaciones se mantienen constantes cuando `x* = γ/δ` e `y* = α/β`. Fíjate en el cruce: el equilibrio de **presas** depende solo de parámetros del **depredador** (γ, δ) y viceversa.

### De dónde sale

Cada término tiene una lectura sencilla: `α·x` son las presas que nacen; `β·x·y`, las que se comen (proporcional a los encuentros entre ambas especies); `δ·x·y`, los depredadores que nacen gracias a esa comida; y `γ·y`, los que mueren. El modelo lo propusieron Lotka (1925) y Volterra (1926), este último para explicar las capturas de peces en el Adriático tras la Primera Guerra Mundial.

```widget
exercise
pregunta: Con γ = 0,6 y δ = 0,02, ¿cuántas presas hay en el equilibrio?
respuesta: 30
tolerancia: 0
unidad: presas
pista: Iguala a cero la ecuación de los depredadores.
solucion: x* = γ / δ = 0,6 / 0,02 = 30.
```

```widget
simulator
predator-prey
```
