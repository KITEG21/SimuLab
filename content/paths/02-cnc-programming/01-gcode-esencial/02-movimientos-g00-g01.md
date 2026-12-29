---
slug: movimientos-g00-g01
title: Movimientos G00 y G01
summary: Rápido para posicionar, avance para cortar.
order: 2
minutes: 11
---

## Los dos movimientos básicos

### G00: posicionamiento rápido

Mueve la herramienta a la velocidad máxima de la máquina. **Nunca se usa para cortar**: sirve para aproximarse y retirarse.

Ojo: según el control y sus parámetros, en G00 cada eje puede moverse a su propia velocidad máxima de forma independiente. La trayectoria **no es necesariamente una recta**: el eje más corto llega antes y el recorrido forma un "codo". Por eso se separan los movimientos: primero se sube Z, luego se mueve en XY y al final se baja.

### G01: interpolación lineal con avance

Se desplaza en línea recta, con todos los ejes coordinados, a la velocidad `F` programada. Es el movimiento de corte.

```gcode
G01 Z-2. F120.
G01 X120. F450.
```

### Modal y heredado

```gcode
G90 G01 X10. Y0. F300.
G91 X20.        (incremental: 20 mm más, a F300)
X20.            (otros 20 mm: X final = 50)
G90             (vuelve a absoluto)
```

### Errores habituales

- Usar G00 dentro del material.
- Olvidar `F` y heredar un avance inadecuado.
- Dejar G91 activo y leer las cotas siguientes como absolutas.
- Mover en XY sin haber subido Z.

### Calcular tiempos

El tiempo de un movimiento G01 es su longitud dividida por F. Una pasada de 100 mm a F500 dura 100 / 500 = 0,2 min = 12 s. Los rápidos también cuentan: en un programa con muchos taladros, el tiempo en G00 puede ser una parte importante del ciclo, y acortar recorridos (ordenar bien los taladros, retirar solo lo necesario con G99) reduce el ciclo sin tocar los parámetros de corte.

```widget
exercise
pregunta: Una pasada de corte de 150 mm se programa a F600. ¿Cuántos segundos dura?
respuesta: 15
tolerancia: 0
unidad: s
pista: t = longitud / F, con F en mm/min. Pasa los minutos a segundos.
solucion: 150 / 600 = 0,25 min = 15 s.
```

### Visualiza la trayectoria

Mueve el deslizador para recorrer el programa paso a paso. Gris discontinuo es G00; ámbar, corte dentro del material. El programa debe fresar a 1 mm de profundidad el rectángulo completo de X10 a X60 y de Y10 a Y40, pero contiene **un error a propósito**: busca el aviso, corrígelo y pulsa *Comprobar programa*. El servidor ejecuta tu versión y comprueba que corta el rectángulo entero: borrar la línea del aviso no basta.

```widget
gcode-viewer
@objetivo sin-avisos
G21 G90
G00 X0 Y0 Z10.
G00 X10. Y10.
G01 Z-1. F150.
G01 X60. F600.
G01 Y40.
G00 X10.
G01 Y10.
G00 Z10.
@solucion
G21 G90
G00 X0 Y0 Z10.
G00 X10. Y10.
G01 Z-1. F150.
G01 X60. F600.
G01 Y40.
G01 X10.
G01 Y10.
G00 Z10.
```

### Escribe tu primer contorno

Ahora el programa lo escribes tú. Con la cara superior de la pieza en Z0, fresa a **1 mm de profundidad** el contorno de un rectángulo de **50 × 30 mm** con la esquina inferior izquierda en **X0 Y0**:

- Entra en X0 Y0 bajando con G01 a F150.
- Recorre los cuatro lados a F400, en el sentido que prefieras.
- Retira la herramienta con G00 al terminar.

El trazo verde del visor es el plano. El servidor da por buena cualquier forma de escribirlo (absoluto o incremental, en un sentido o en otro) siempre que corte exactamente eso y no deje avisos.

```widget
gcode-viewer
@objetivo trayectoria
G21 G90 G17
G00 X0 Y0 Z5.
(escribe aquí la entrada y el contorno)
@solucion
G21 G90 G17
G00 X0 Y0 Z5.
G01 Z-1. F150.
G01 X50. F400.
G01 Y30.
G01 X0
G01 Y0
G00 Z5.
```
