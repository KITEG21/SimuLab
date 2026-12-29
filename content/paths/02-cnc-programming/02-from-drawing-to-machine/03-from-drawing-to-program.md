---
slug: from-drawing-to-program
title: Del plano al programa
summary: Leer un plano sencillo, ordenar las operaciones y escribir el programa completo.
order: 3
minutes: 20
---

## Un método para no empezar por el G-code

Escribir un programa empieza mucho antes de la primera línea. Sigue siempre el mismo orden:

1. **Lee el plano entero.** Cotas, tolerancias, acabados, material y cantidad. Marca lo que es crítico.
2. **Elige el cero de pieza.** Un punto fácil de palpar y del que salgan las cotas del plano: si el plano se acota desde la esquina inferior izquierda, el cero va ahí. Así no hay que recalcular cotas (y no se cometen errores al hacerlo).
3. **Ordena las operaciones.** Primero lo que quita más material y después lo que necesita precisión; agrupa por herramienta para reducir cambios.
4. **Elige herramientas y parámetros.** Diámetro, tipo, Vc y avance del catálogo; calcula S y F.
5. **Calcula las coordenadas** de cada punto de la trayectoria y apúntalas en una tabla.
6. **Escribe el programa** con la estructura de siempre: cabecera de seguridad, una sección por herramienta y cierre.
7. **Verifica**: simulación, prueba en vacío y primer artículo.

### Hoja de proceso

Una tabla sencilla evita olvidos y sirve de documentación para el operario:

| Op. | Herramienta | Operación | S (rpm) | F (mm/min) | Profundidad |
| --- | --- | --- | --- | --- | --- |
| 10 | T1 fresa Ø6, corte al centro | Ranura perimetral | 4000 | 600 | Z−2 |
| 20 | T2 broca Ø6,8 | Dos taladros | 1800 | 150 | Z−12 |

### El plano

Placa de **80 × 50 mm**, cero de pieza en la esquina inferior izquierda de la cara superior (Z0):

- **Op. 10**: una ranura de 2 mm de profundidad que sigue el contorno de la placa: de X0 Y0 a X80 Y0, sube hasta Y42, redondea la esquina superior derecha con **R8** hasta X72 Y50, va hasta X8 Y50, redondea la esquina superior izquierda con **R8** hasta X0 Y42 y vuelve a X0 Y0. La fresa corta al centro, así que puede entrar en vertical en X0 Y0 (a F200).
- **Op. 20**: dos taladros de fondo Z−12 en **X20 Y25** y **X60 Y25**, con G81, plano R a 2 mm.

### Programa la placa completa

Escribe el programa con los dos cambios de herramienta. El visor no simula la compensación de radio, así que la fresa sigue exactamente la línea del plano (en una ranura es lo que quieres). Recuerda:

- G43 con su H tras **cada** cambio de herramienta, antes de bajar en Z.
- Arcos con G02 o G03 según el sentido en que recorras el contorno.
- Cancelar el ciclo con G80 y retirar antes del segundo cambio.

```widget
gcode-viewer
@objective toolpath
%
O2001 (PLACA 80X50)
G21 G17 G40 G49 G80 G90
(OP 10 - T1 FRESA D6 RANURA)
@solution
%
O2001 (PLACA 80X50)
G21 G17 G40 G49 G80 G90
(OP 10 - T1 FRESA D6 RANURA)
T1 M06
G54
S4000 M03
G00 X0 Y0
G43 H1 Z50.
G00 Z2.
G01 Z-2. F200.
G01 X80. F600.
G01 Y42.
G03 X72. Y50. R8.
G01 X8.
G03 X0 Y42. R8.
G01 Y0
G00 Z50.
(OP 20 - T2 BROCA D6.8)
T2 M06
S1800 M03
G00 X20. Y25.
G43 H2 Z50.
G99 G81 X20. Y25. Z-12. R2. F150.
X60.
G80
G00 Z50.
M05
G91 G28 Z0.
G90
M30
%
```

### Errores típicos al pasar del plano al programa

- **Cotas encadenadas mal sumadas.** Si el plano acota de agujero a agujero, suma desde el cero antes de escribir; o usa G91 solo en ese tramo y vuelve a G90.
- **Arco con el sentido cambiado.** Recorre el contorno con el dedo sobre el plano: si al girar en la esquina vas en sentido antihorario visto desde arriba, es G03.
- **Olvidar el corrector de la segunda herramienta.** El primer G43 no sirve para la T2.
- **Profundidad con signo equivocado.** Con el cero en la cara superior, todo lo que está dentro del material es Z negativa.

> En una pieza real añadirías refrigerante (M08/M09), entrada y salida tangenciales en los contornos y, si el contorno es exterior, compensación G41 con una entrada lineal fuera de la pieza.
