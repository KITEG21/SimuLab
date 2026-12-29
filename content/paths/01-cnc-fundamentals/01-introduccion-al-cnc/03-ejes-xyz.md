---
slug: ejes-xyz
title: Ejes X, Y y Z
summary: Sentido de los ejes, ceros de máquina y de pieza, absoluto e incremental.
order: 3
minutes: 9
---

## El sistema de coordenadas de la máquina

Las máquinas herramienta usan un sistema cartesiano **dextrógiro** definido en la norma ISO 841. Dos reglas lo fijan todo:

1. **Z es el eje del husillo.** En una fresadora vertical, Z es vertical.
2. **El sentido positivo de cada eje es el que aleja la herramienta de la pieza.** Por eso Z+ sube y cualquier cota Z negativa (con el cero en la cara superior de la pieza) está *dentro* del material.

En una fresadora vertical de 3 ejes:

- **X**: desplazamiento longitudinal (el recorrido más largo de la mesa).
- **Y**: desplazamiento transversal.
- **Z**: desplazamiento vertical del husillo.

### Regla de la mano derecha

Con la mano derecha, el **pulgar** señala X+, el **índice** Y+ y el **corazón** Z+ (en una fresadora vertical, hacia arriba). Es la convención que encontrarás en los manuales de máquina; sirve para no equivocar el signo de una aproximación.

```widget
diagram
ejes-fresadora
```

### En el torno

El torno trabaja en **X** (perpendicular al eje de giro) y **Z** (a lo largo del eje de giro). Z+ se aleja del plato y X+ se aleja del eje de la pieza. Casi todos los tornos programan **X en diámetro**: pasar de X40 a X36 quita 2 mm por el radio.

```widget
diagram
ejes-torno
```

### Cero de máquina y cero de pieza

- El **cero de máquina** es una referencia fija definida por el fabricante; la máquina la busca al arrancar (búsqueda de referencia).
- El **cero de pieza** (*work offset*, G54–G59) lo elige el programador sobre la pieza: una esquina, el centro de un agujero, la cara superior. Durante la preparación se mide su posición respecto al cero de máquina y se guarda en el control.

```widget
diagram
cero-maquina-pieza
```

### Absoluto e incremental

- **G90 (absoluto)**: cada coordenada es una posición respecto al cero de pieza.
- **G91 (incremental)**: cada coordenada es un desplazamiento desde la posición actual.

Confundirlos es una de las causas más frecuentes de colisión en una máquina real. (En los tornos Fanuc el incremental se escribe con las direcciones **U** y **W**, porque allí G90 es un ciclo de cilindrado.)

### Comprueba

```widget
exercise
pregunta: La herramienta está en X10. Se ejecuta G91 y después X25. y X-5. ¿En qué X termina?
respuesta: 30
tolerancia: 0
unidad: mm
pista: En G91 cada cota se suma a la posición actual.
solucion: 10 + 25 − 5 = 30: la herramienta termina en X30.
```

```widget
exercise
pregunta: En un torno programado en diámetro pasas de X48 a X42. ¿Cuántos mm cortas por el radio?
respuesta: 3
tolerancia: 0
unidad: mm
pista: X es el diámetro: la profundidad por el radio es la mitad de la diferencia.
solucion: (48 − 42) / 2 = 3 mm.
```
