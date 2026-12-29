---
slug: macros-y-variables
title: Macros y variables
summary: Variables, operaciones, saltos y bucles en Fanuc Custom Macro B; un círculo de taladros paramétrico.
order: 1
minutes: 20
---

## Programas que calculan

Un programa normal tiene todas las cotas escritas. Un **programa paramétrico** (macro) las calcula: el mismo código sirve para una familia de piezas cambiando unos pocos valores. En Fanuc se llama *Custom Macro B*; Siemens lo resuelve con variables R y parámetros de usuario, y Heidenhain con parámetros Q. Aquí usamos la sintaxis Fanuc, la más extendida en taller.

### Variables

| Rango | Tipo | Vida |
| --- | --- | --- |
| `#1`–`#33` | Locales | Solo dentro de la macro que las recibe |
| `#100`–`#199` | Comunes | Se borran al apagar el control |
| `#500`–`#999` | Comunes retenidas | Se conservan al apagar |
| `#1000` en adelante | De sistema | Posiciones, correctores, alarmas, estado del control |

Una variable sin valor está **vacía**, que no es lo mismo que cero. Las cotas pueden ser expresiones entre corchetes: `G01 X[#24 + 10] F#9`.

### Operaciones y funciones

`+ − * /`, `SIN[ ]`, `COS[ ]`, `TAN[ ]`, `ATAN[ ]`, `SQRT[ ]`, `ABS[ ]`, `ROUND[ ]`, `FIX[ ]` (trunca) y `FUP[ ]` (redondea hacia arriba). Los ángulos van en **grados**. Los corchetes agrupan; los paréntesis siguen siendo comentarios.

### Saltos y bucles

```gcode
IF [#1 GT 10.] GOTO 100      (salto condicional a N100)
IF [#2 EQ 0] THEN #3 = 1     (asignación condicional)
WHILE [#30 LT #11] DO 1      (bucle mientras se cumpla)
  ...
END 1
```

Comparadores: `EQ` (igual), `NE` (distinto), `GT` (mayor), `GE` (mayor o igual), `LT` (menor) y `LE` (menor o igual).

### Llamar a una macro con argumentos

`G65 P9010 X50. Y40. R30. H6. A0` llama al programa O9010 y le pasa argumentos: cada letra se carga en una variable local fija. Las más usadas:

| Letra | Variable | Letra | Variable |
| --- | --- | --- | --- |
| A | #1 | H | #11 |
| B | #2 | R | #18 |
| C | #3 | X | #24 |
| D | #7 | Y | #25 |
| F | #9 | Z | #26 |

### Ejemplo: círculo de taladros

```gcode
O9010 (CIRCULO DE TALADROS)
(X=#24 Y=#25 CENTRO, R=#18 RADIO, H=#11 AGUJEROS, A=#1 ANGULO INICIAL)
#30 = 0
WHILE [#30 LT #11] DO 1
  #31 = #1 + #30 * 360 / #11
  X[#24 + #18 * COS[#31]] Y[#25 + #18 * SIN[#31]]
  #30 = #30 + 1
END 1
M99
```

El programa principal prepara el ciclo fijo y llama a la macro:

```gcode
G90 G99 G81 Z-10. R2. F120. L0   (ciclo preparado, sin taladrar todavía)
G65 P9010 X50. Y40. R30. H6. A0
G80
```

`L0` (o `K0`, según el control) deja el ciclo activo sin taladrar en ese bloque; cada posición X Y que escribe la macro taladra un agujero. Para seis agujeros a 60° se cambia `H6`; para un círculo mayor, `R`. El programa no se toca.

### Seguridad con macros

- Comprueba los argumentos al principio: `IF [#11 LE 0] GOTO 900` con `N900 #3000 = 1 (FALTA H)` genera una alarma clara en lugar de un movimiento imprevisto.
- Las variables de sistema que escriben correctores o posiciones son potentes y peligrosas: documenta cuáles usa cada macro.
- Una macro se verifica igual que cualquier programa: simulación, vacío y primera pieza.

### Comprueba

```widget
exercise
pregunta: Con la llamada G65 P9010 X50. Y40. R30. H6. A0, ¿cuál es la coordenada X del segundo agujero (#30 = 1)?
respuesta: 65
tolerancia: 0
unidad: mm
pista: #31 = 0 + 1 · 360 / 6 = 60°. X = #24 + #18 · COS[#31].
solucion: X = 50 + 30 · cos 60° = 50 + 15 = 65.
```

```widget
exercise
pregunta: Un bucle WHILE [#5 LE 12.] DO 1 empieza con #5 = 0 y suma 1,5 en cada vuelta. ¿Cuántas veces se ejecuta el cuerpo del bucle?
respuesta: 9
tolerancia: 0
unidad: vueltas
pista: Se ejecuta con #5 = 0; 1,5; 3; … mientras #5 ≤ 12.
solucion: Valores 0, 1,5, 3, 4,5, 6, 7,5, 9, 10,5 y 12: nueve vueltas. Con 13,5 la condición ya no se cumple.
```
