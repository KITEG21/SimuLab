---
slug: introduccion-al-gcode
title: Introducción al G-code
summary: El idioma de la máquina, bloque a bloque.
order: 3
minutes: 10
---

## Leer un programa

Un programa CNC es una secuencia de **bloques** (líneas). Cada bloque contiene **palabras**: una letra seguida de un número.

- **G**: funciones preparatorias (tipo de movimiento, unidades, planos, compensaciones).
- **M**: funciones auxiliares (husillo, refrigerante, cambio de herramienta, fin de programa).
- **X / Y / Z**: coordenadas.
- **F**: avance. **S**: velocidad del husillo. **T**: herramienta.
- **H / D**: número de corrector de longitud y de radio.

### Ejemplo mínimo (fresadora, control tipo Fanuc)

```gcode
%
O1001 (PLANEADO)
G21 G17 G40 G49 G80 G90   (mm, plano XY, cancelaciones, absoluto)
T1 M06                    (herramienta 1 al husillo)
G54                       (cero de pieza 1)
S3000 M03                 (husillo a derechas)
G00 X-10. Y0.             (aproximación rápida en XY)
G43 H1 Z50.               (corrector de longitud 1 y bajada segura)
M08                       (refrigerante)
G00 Z2.
G01 Z-1. F150.            (entrada en el material)
G01 X110. F600.           (pasada)
G00 Z50.                  (retirada)
M09                       (refrigerante off)
M05                       (husillo parado)
G91 G28 Z0.               (Z a referencia)
M30                       (fin de programa)
%
```

### Lo que no puede faltar

- **G43 H tras cada cambio de herramienta.** Sin corrector de longitud el control no sabe cuánto mide la herramienta: la punta no llega a la cota programada o, peor, choca contra la pieza. El número H suele coincidir con el de la herramienta.
- **El punto decimal.** En muchos controles Fanuc `X10` sin punto se interpreta en la unidad mínima (0,001 mm), es decir, 0,010 mm, salvo que un parámetro active la programación tipo calculadora. Escribe siempre `X10.`.

### Códigos modales

G00/G01, G90/G91, G21, G54, F y S permanecen activos hasta que otro código los cambia. Por eso un programa puede ser corto, y también por eso un modo heredado es peligroso: un bloque `X80.` después de un `G01 F600.` corta a F600 aunque no lleve G.

### Buenas prácticas

Comenta los bloques, declara unidades y cancelaciones al principio, numera herramientas y correctores de forma coherente y separa las operaciones. Un programa legible se verifica y se depura mucho más rápido.

### Corrige el programa

A este programa le falta algo imprescindible tras el cambio de herramienta. Edítalo hasta que el visor no muestre ningún aviso.

```widget
gcode-viewer
@objective no-warnings
G21 G17 G40 G49 G80 G90
T1 M06
G54
S3000 M03
G00 X-10. Y0.
G00 Z50.
G00 Z2.
G01 Z-1. F150.
G01 X110. F600.
G00 Z50.
M30
@solution
G21 G17 G40 G49 G80 G90
T1 M06
G54
S3000 M03
G00 X-10. Y0.
G43 H1 Z50.
G00 Z2.
G01 Z-1. F150.
G01 X110. F600.
G00 Z50.
M30
```
