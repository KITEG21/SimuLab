---
slug: subprogramas-y-transformaciones
title: Subprogramas y transformaciones
summary: Repeticiones con M98, pasadas en profundidad, ceros locales, giro y simetría del sistema de coordenadas.
order: 2
minutes: 17
---

## Escribir una vez, mecanizar muchas

### Subprogramas con repetición

`M98` llama a un subprograma que termina en `M99`. Casi todos los controles permiten repetirlo: en Fanuc, `M98 P1000 L4` o, según la serie, `M98 P41000` (las cuatro primeras cifras son las repeticiones y las cuatro últimas el número de programa). Consulta el manual de tu control antes de usarlo.

### Pasadas en profundidad con incremental

Un truco clásico: el subprograma baja una pasada **en incremental** y recorre el contorno. Al repetirlo N veces, cada llamada baja un poco más.

```gcode
O1000 (UNA PASADA DE 1,5 MM)
G91 G01 Z-1.5 F150.
G90 G01 X60. F500.
Y40.
X0
Y0
M99
```

```gcode
G00 X0 Y0 Z1.
G01 Z0 F150.          (la herramienta empieza tocando la cara)
M98 P1000 L4          (cuatro pasadas: Z−1,5, −3, −4,5 y −6)
G90 G00 Z50.
```

Dos detalles evitan sustos: el subprograma vuelve a **G90** antes de moverse en XY, y el principal se asegura de estar en G90 al terminar.

### Cero local: G52

`G52 X100. Y0` desplaza temporalmente el cero de pieza 100 mm en X **sin tocar G54**. Con varias piezas iguales en la mesa se programa una y se mecaniza en cada posición:

```gcode
G52 X0 Y0     M98 P2000
G52 X100. Y0  M98 P2000
G52 X200. Y0  M98 P2000
G52 X0 Y0     (cancela el desplazamiento)
```

(En un programa real, cada `G52` y cada `M98` van en su propio bloque.)

### Giro: G68

`G68 X0 Y0 R45.` gira el sistema de coordenadas 45° alrededor de X0 Y0; `G69` lo cancela. Sirve para un mismo detalle repetido en ángulo (ranuras radiales, alojamientos girados) sin recalcular coordenadas con senos y cosenos.

### Simetría: G51.1

`G51.1 X0` crea la imagen especular respecto a la recta X = 0; `G50.1` la cancela. Cuidado: la simetría **invierte el sentido de los arcos (G02 ↔ G03) y de la compensación (G41 ↔ G42)**, así que una pasada en concordancia se convierte en oposición. Muchos programadores prefieren escribir la pieza simétrica completa por eso.

### Cuándo usar cada herramienta

| Necesidad | Herramienta |
| --- | --- |
| Misma operación en varias piezas o posiciones | Subprograma + `G52` (o varios ceros G54–G59) |
| Misma forma a varias profundidades | Subprograma en incremental con repetición |
| Detalle repetido en ángulo | `G68` o una macro |
| Familia de piezas con cotas variables | Macro con argumentos (`G65`) |

### Comprueba

```widget
exercise
pregunta: Hay que bajar un contorno 7,5 mm con pasadas iguales de como máximo 2 mm usando un subprograma incremental. ¿Cuántas repeticiones (L) programas como mínimo?
respuesta: 4
tolerancia: 0
unidad: repeticiones
pista: Divide la profundidad total entre la máxima por pasada y redondea hacia arriba.
solucion: 7,5 / 2 = 3,75 → 4 pasadas de 1,875 mm.
```

```widget
exercise
pregunta: Con G52 X150. activo sobre un G54 que está en X−400 de máquina, el programa manda G00 X20. ¿En qué X de máquina queda la herramienta?
respuesta: -230
tolerancia: 0
unidad: mm
pista: Suma el cero de pieza, el desplazamiento local y la cota programada.
solucion: −400 + 150 + 20 = −230.
```
