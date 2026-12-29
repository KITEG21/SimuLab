---
slug: ciclos-de-torneado
title: Ciclos de torneado
summary: Desbaste con G71, acabado con G70 y roscado con G76.
order: 2
minutes: 11
---

## Que el control reparta las pasadas

Programar a mano cada pasada de desbaste es largo y propenso a errores. Los ciclos fijos de torno reciben **el perfil final** y calculan las pasadas.

### G71: desbaste longitudinal

Formato de dos bloques en Fanuc 0i-TF:

```gcode
G00 X42. Z2.        (punto de inicio del ciclo, fuera del bruto)
G71 U2. R0.5
G71 P10 Q20 U0.4 W0.1 F0.25
N10 G00 X26.
G01 Z0 F0.1
G01 X30. Z-2.
G01 Z-25.
G01 X36. Z-35.
N20 G01 X42.
```

- Primer bloque: `U2.` profundidad de cada pasada (por el radio) y `R0.5` retirada.
- Segundo bloque: `P10 Q20` primer y último bloque del perfil; `U0.4 W0.1` sobremetal para acabado en X (diámetro) y en Z; `F0.25` avance de desbaste.

```widget
diagram
ciclo-g71
```

### G70: acabado

`G70 P10 Q20` recorre el mismo perfil con los avances programados dentro de él (aquí F0.1), normalmente con otra herramienta y a más Vc.

### G76: roscado en varias pasadas

Una rosca se corta en varias pasadas cada vez más finas, con el avance sincronizado con el giro: **F es el paso de la rosca** (F1.5 para M20×1,5). Se programa siempre con **G97** (rpm fijas), porque la sincronización y la entrada en cada pasada exigen una velocidad constante.

### G75: ranurado

Ranuras con picoteo en X, útil con herramientas de tronzar o ranurar.

### Recomendaciones

- Simula el ciclo: un perfil que no es monótono en X (tipo I) puede dar alarma o dejar material.
- Revisa el sobremetal: demasiado poco deja marcas de desbaste; demasiado sobrecarga la plaquita de acabado.
- Con G96, el límite de G50 no es opcional.

### Comprueba

```widget
exercise
pregunta: Cilindras 90 mm con G97 S1500 y G99 F0.2. ¿Cuántos segundos dura la pasada?
respuesta: 18
tolerancia: 1
unidad: s
pista: F (mm/min) = n · f; t = longitud / F.
solucion: F = 1500 · 0,2 = 300 mm/min; 90 / 300 = 0,3 min = 18 s.
```
