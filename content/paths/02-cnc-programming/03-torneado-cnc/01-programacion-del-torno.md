---
slug: programacion-del-torno
title: Programar un torno
summary: Diámetro, G96/G97, G50, avance por vuelta y radio de punta.
order: 1
minutes: 13
---

## Lo que cambia respecto a la fresadora

### Ejes y diámetro

El torno trabaja en el plano **XZ** (G18). Z sigue el eje de la pieza (Z+ se aleja del plato) y X es radial. **X se programa en diámetro**: `X30.` es un diámetro de 30 mm.

```widget
diagram
ejes-torno
```

En los Fanuc de torno (sistema A) el incremental no se escribe con G91, sino con **U** (en X, también en diámetro) y **W** (en Z). Cuidado: en ese sistema **G90 es un ciclo de cilindrado**, no "modo absoluto".

### Velocidad de corte constante: G96 y G50

Al refrentar, el diámetro cambia continuamente. Con **G96 S180** el control mantiene Vc = 180 m/min recalculando las rpm en cada punto (n = 1000 · Vc / (π · D)). Al acercarse al centro, D tiende a cero y las rpm se dispararían: por eso **antes de G96 se limita la velocidad con G50 S…** (rpm máximas).

**G97 S…** fija las rpm. Se usa para taladrar en el centro y para roscar.

### Avance por vuelta

En torno lo habitual es **G99** (avance en mm/rev): `F0.2` significa 0,2 mm por vuelta, sea cual sea la velocidad. G98 vuelve a mm/min.

### Compensación del radio de punta

La plaquita no es un punto: tiene un radio (0,4 / 0,8 / 1,2 mm). En cilindros y caras planas no importa, pero en **chaflanes, conos y radios** la forma sale mal si no se compensa. **G41/G42** activan la compensación del radio de punta; el control necesita conocer el radio y la orientación de la punta de cada herramienta.

### Un perfil de acabado

Cilindrado con chaflán y cono. El visor dibuja Z en horizontal y el radio en vertical, con el eje de la pieza en la línea inferior; incluye una estimación de tiempo calculada con G96 y G50. Prueba a borrar la línea `G50 S3000` y observa el aviso.

```widget
gcode-viewer
@torno
G21 G18 G40 G99
G50 S3000
T0101
G96 S200 M03
G00 X42. Z2.
G00 X26.
G01 Z0 F0.1
G01 X30. Z-2.
G01 Z-25. F0.2
G01 X36. Z-35.
G01 X42.
G00 Z2.
```

### Programa un perfil

Escribe el perfil de acabado de este eje, con la cara frontal en Z0:

| Tramo | Desde | Hasta |
| --- | --- | --- |
| Chaflán 1 × 45° | Ø18 en Z0 | Ø20 en Z−1 |
| Cilindro | Ø20 en Z−1 | Ø20 en Z−15 |
| Escalón (refrentado) | Ø20 en Z−15 | Ø28 en Z−15 |
| Cilindro | Ø28 en Z−15 | Ø28 en Z−30 |
| Cono | Ø28 en Z−30 | Ø34 en Z−40 |

Aproxima en G00 hasta X18. Z2., entra con G01 hasta la cara y recorre el perfil con avances por vuelta (F0.1 en el chaflán, F0.15 en el resto). Termina en Ø34 Z−40 y retira con G00. Recuerda que X es diámetro.

```widget
gcode-viewer
@torno
@objetivo trayectoria
G21 G18 G40 G99
G50 S3000
T0101
G96 S200 M03
G00 X18. Z2.
@solucion
G21 G18 G40 G99
G50 S3000
T0101
G96 S200 M03
G00 X18. Z2.
G01 Z0 F0.1
G01 X20. Z-1.
G01 Z-15. F0.15
G01 X28.
G01 Z-30.
G01 X34. Z-40.
G00 X40.
G00 Z2.
```

### Comprueba

```widget
exercise
pregunta: Con G50 S3000 y G96 S200, ¿a cuántas rpm gira el husillo en Ø40 mm?
respuesta: 1592
tolerancia: 1
unidad: rpm
pista: n = 1000 · Vc / (π · D), y luego comprueba si supera el límite de G50.
solucion: 1000 · 200 / (π · 40) ≈ 1592 rpm, por debajo de 3000.
```

```widget
exercise
pregunta: Y en Ø15 mm, ¿a cuántas rpm?
respuesta: 3000
tolerancia: 0
unidad: rpm
pista: Calcula las rpm de G96 y compáralas con G50.
solucion: G96 pediría ≈ 4244 rpm; G50 lo limita a 3000 rpm.
```

> El sentido G02/G03 en torno se define mirando el plano desde Y+. En un torno con torreta delantera X+ apunta hacia el operario, así que los arcos parecen invertidos respecto a un dibujo con X hacia arriba. Comprueba siempre en la simulación del control.
