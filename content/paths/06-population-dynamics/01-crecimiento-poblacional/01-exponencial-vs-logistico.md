---
slug: exponencial-vs-logistico
title: Exponencial frente a logístico
summary: Qué ocurre cuando los recursos se acaban.
order: 1
minutes: 8
---

## Dos modelos de crecimiento

Sin límites, una población crece de forma **exponencial**: `N(t+1) = N(t) · (1 + r)`. Con recursos limitados aparece la **capacidad de carga K** y el modelo **logístico**:

```text
N(t+1) = N(t) + r · N(t) · (1 − N(t) / K)
```

El factor `(1 − N/K)` frena el crecimiento al acercarse a K: cuando N es pequeño vale casi 1 y el crecimiento es prácticamente exponencial; cuando N se acerca a K tiende a 0 y la población se estabiliza.

### Por qué importa

El crecimiento exponencial describe bien una colonia de bacterias recién sembrada en una placa o una especie invasora sin competidores, pero solo durante un tiempo: tarde o temprano el alimento, el espacio o los residuos limitan el crecimiento. La capacidad de carga K resume todos esos límites en un número.

Un detalle que suele sorprender: en el modelo exponencial con r = 0,1 una población se duplica cada ~7 generaciones (1,1⁷ ≈ 1,95). Por eso las curvas parecen planas al principio y luego "explotan".

```widget
exercise
pregunta: Una población de 200 individuos crece de forma exponencial con r = 0,1. ¿Cuántos habrá tras 3 generaciones?
respuesta: 266.2
tolerancia: 1
unidad: individuos
pista: N(t) = N₀ · (1 + r)ᵗ.
solucion: 200 · 1,1³ = 200 · 1,331 = 266,2.
```

### Experimenta

Usa los controles y responde: ¿cuándo se separan las dos curvas? ¿Qué valor alcanza la población logística?

```widget
simulator
population-dynamics
```
