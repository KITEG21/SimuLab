---
slug: inhibicion-enzimatica
title: Inhibición enzimática
summary: Competitiva frente a no competitiva.
order: 2
minutes: 8
---

## Dos formas de frenar una enzima

| Tipo | Se une a | Efecto aparente |
| --- | --- | --- |
| **Competitiva** | el sitio activo | Km ↑, Vmax igual |
| **No competitiva** | otro sitio | Vmax ↓, Km igual |

### Comprueba

1. Con inhibidor competitivo, sube [S] hasta 400 µM: la velocidad casi recupera Vmax.
2. Con inhibidor no competitivo, repite: la velocidad nunca llega a la Vmax original.

El factor de ambos efectos es `1 + [I]/Ki`: con [I] = Ki, el Km aparente (competitiva) o la Vmax aparente (no competitiva pura) cambian en un factor 2.

Existen además la inhibición **acompetitiva** (el inhibidor solo se une al complejo enzima-sustrato y reduce Km y Vmax) y la **mixta**; el simulador muestra los dos casos extremos.

Muchos fármacos son inhibidores competitivos: las estatinas, por ejemplo, compiten con el sustrato natural de la HMG-CoA reductasa, la enzima clave en la síntesis de colesterol.

```widget
exercise
pregunta: Km = 20 µM. Con un inhibidor competitivo de Ki = 10 µM a [I] = 30 µM, ¿cuánto vale el Km aparente?
respuesta: 80
tolerancia: 0
unidad: µM
pista: Km aparente = Km · (1 + [I]/Ki).
solucion: 20 · (1 + 30/10) = 80 µM.
```
