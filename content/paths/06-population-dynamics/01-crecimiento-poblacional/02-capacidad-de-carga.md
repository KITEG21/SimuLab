---
slug: capacidad-de-carga
title: Capacidad de carga y oscilaciones
summary: Cuando r es demasiado grande el sistema no se estabiliza.
order: 2
minutes: 8
---

## K y r: dos parámetros, dos efectos

- **K** fija el valor al que tiende la población.
- **r** determina la rapidez del crecimiento.

### Predice antes de simular

1. Duplica K: ¿cambia el tiempo en llegar al equilibrio? ¿Y el valor final?
2. Baja N₀ a 1: ¿cuántas generaciones tarda la fase de arranque?
3. Sube r por encima de 1: ¿qué pasa con la curva alrededor de K?

En el modelo discreto la población se acerca a K sin oscilar si r < 1; con 1 < r < 2 sobrepasa K y oscila de forma amortiguada; por encima de 2 alterna entre dos valores y, a partir de r ≈ 2,57, el comportamiento se vuelve caótico: pequeñas diferencias en N₀ dan trayectorias completamente distintas. Puedes explorarlo con el simulador (r llega hasta 3) y el escenario «Caos». En poblaciones reales, los retardos de reproducción producen efectos parecidos.

El crecimiento por generación (`r · N · (1 − N/K)`) es máximo cuando N = K/2: es el punto de inflexión de la curva en S. Es el principio del "rendimiento máximo sostenible" en pesquerías: extraer justo lo que crece cuando la población está en K/2.

```widget
exercise
pregunta: Con r = 0,5 y K = 1000, ¿cuánto crece la población en una generación si N = 500?
respuesta: 125
tolerancia: 0
unidad: individuos
pista: ΔN = r · N · (1 − N/K).
solucion: 0,5 · 500 · (1 − 0,5) = 125. Es el máximo posible con esos r y K.
```
