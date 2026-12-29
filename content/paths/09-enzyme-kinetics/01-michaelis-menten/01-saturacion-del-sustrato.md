---
slug: saturacion-del-sustrato
title: Saturación del sustrato
summary: Vmax, Km y la curva hiperbólica.
order: 1
minutes: 8
---

## La ecuación

```text
v = Vmax · [S] / (Km + [S])
```

- **Vmax**: velocidad cuando todas las enzimas están ocupadas.
- **Km**: concentración de sustrato a la que `v = Vmax / 2`. Un Km bajo indica alta afinidad.

### Lectura de la curva

- Con poco sustrato ([S] mucho menor que Km), la velocidad es casi proporcional a [S]: hay enzimas libres de sobra.
- Con mucho sustrato ([S] mucho mayor que Km), casi todas las enzimas están ocupadas y la velocidad se acerca a Vmax: añadir sustrato apenas cambia nada.
- Km sirve para comparar enzimas: la hexoquinasa tiene un Km para la glucosa de ~0,1 mM y la glucoquinasa del hígado de ~10 mM, por eso esta última solo trabaja a fondo después de comer.

### Practica

Fija el tipo de inhibidor en *Sin inhibidor*, coloca [S] = Km y comprueba que la velocidad es la mitad de Vmax.

```widget
simulator
enzyme-kinetics
```

### Comprueba

```widget
exercise
pregunta: Con Vmax = 120 µmol/min y Km = 30 µM, ¿qué velocidad hay con [S] = 90 µM?
respuesta: 90
tolerancia: 0
unidad: µmol/min
pista: v = Vmax · [S] / (Km + [S]).
solucion: 120 · 90 / (30 + 90) = 90 µmol/min.
```
