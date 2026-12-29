---
slug: estructura-de-un-programa
title: Estructura de un programa
summary: Cabecera, operaciones, cambios de herramienta y cierre seguro.
order: 1
minutes: 7
---

## Anatomía de un programa

Un programa profesional se organiza en tres zonas.

### Cabecera de seguridad

Fija unidades, plano, cancelaciones y modo de coordenadas, para no heredar nada de un programa anterior:

```gcode
G21 G17 G40 G49 G80 G90
```

`G40` cancela la compensación de radio, `G49` la de longitud y `G80` cualquier ciclo fijo.

### Cada operación

Una operación empieza siempre igual: herramienta, cero de pieza, husillo, aproximación en XY y **corrector de longitud con una cota Z segura**:

```gcode
T3 M06
G54
S4500 M03
G00 X20. Y20.
G43 H3 Z50.
M08
```

Repetir esta secuencia en cada operación permite rearrancar el programa desde cualquier herramienta.

### Cierre

Retira la herramienta, apaga refrigerante y husillo, lleva Z a referencia y termina:

```gcode
G00 Z50.
M09
M05
G91 G28 Z0.
G90
M30
```

`G91 G28 Z0.` manda Z a la referencia *directamente desde donde está*: en incremental, "0" significa "sin punto intermedio". Con `G90 G28 Z0.` pasaría antes por Z0 de la pieza.

### Convenciones que ahorran errores

- Un comentario por operación: `(T3 FRESA D10 CONTORNO)`.
- Mismo número de herramienta, de H y de D.
- Punto decimal en todas las cotas.
- Simulación del programa completo antes de enviarlo a la máquina.
