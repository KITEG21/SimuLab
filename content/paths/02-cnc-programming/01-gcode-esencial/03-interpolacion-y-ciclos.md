---
slug: interpolacion-y-ciclos
title: Interpolación circular y ciclos fijos
summary: Arcos con I/J y R, taladrado con G81/G83 y subprogramas.
order: 3
minutes: 13
---

## Interpolación circular

**G02** describe un arco en sentido horario y **G03**, antihorario, mirando el plano de trabajo desde el lado positivo del tercer eje (en G17, desde arriba). El arco se define con el **punto final** y, además:

- **I, J**: distancias *incrementales* desde el punto de inicio hasta el centro (en X e Y).
- **R**: el radio. Con R positivo el control elige el arco de 180° o menos; con **R negativo**, el de más de 180°. Una circunferencia completa no puede programarse con R: necesita I/J.

Las dos formas siguientes describen el **mismo** semicírculo partiendo de X0 Y0 (son alternativas, no un programa):

```gcode
G02 X50. Y0. I25. J0. F300.   (centro en X25 Y0)
G02 X50. Y0. R25. F300.       (mismo arco con radio)
```

### Ejemplo resuelto

La herramienta está en X40 Y10 y el bloque es `G03 X20. Y30. I-20. J0`. El centro está en (40 − 20, 10 + 0) = X20 Y10. El radio es la distancia del inicio al centro (20 mm) y el final (X20 Y30) está también a 20 mm del centro: el arco es coherente. Si las dos distancias no coinciden, el control da alarma.

```widget
exercise
pregunta: La herramienta está en X50 Y20 y programas G02 … I-15. J10. ¿Cuál es la coordenada X del centro?
respuesta: 35
tolerancia: 0
unidad: mm
pista: I es la distancia en X desde el punto de inicio hasta el centro.
solucion: X del centro = 50 + (−15) = 35.
```

### Dibuja un arco

Un cuarto de circunferencia en sentido antihorario con centro en el origen. Cambia G03 por G02 y comprueba por qué el arco da la vuelta larga (270°).

```widget
gcode-viewer
G21 G90 G17
G00 X0 Y0 Z5.
G00 X30. Y0.
G01 Z-1. F150.
G03 X0 Y30. I-30. J0 F400.
G01 X0 Y0
G00 Z5.
```

### Programa una esquina redondeada

Fresa a 1 mm de profundidad (Z−1) el contorno de una placa de 60 × 40 mm con la esquina inferior izquierda en X0 Y0 y la **esquina inferior derecha redondeada con R10**. Entra en X0 Y0 con G01 a F150 y recorre el contorno a F400. Puedes usar R o I/J, y el sentido que quieras: piensa si el arco es G02 o G03 según el sentido en que lo recorras.

```widget
gcode-viewer
@objetivo trayectoria
G21 G90 G17
G00 X0 Y0 Z5.
G01 Z-1. F150.
@solucion
G21 G90 G17
G00 X0 Y0 Z5.
G01 Z-1. F150.
G01 X50. F400.
G03 X60. Y10. R10.
G01 Y40.
G01 X0
G01 Y0
G00 Z5.
```

## Ciclos fijos de taladrado

Un ciclo fijo resume en un bloque una secuencia repetitiva. Mientras está activo, cada nueva posición XY repite el ciclo; `G80` lo cancela.

| Ciclo | Uso |
| --- | --- |
| G81 | Taladrado simple |
| G82 | Taladrado con espera en el fondo (avellanados) |
| G83 | Taladrado con picoteo (Q = profundidad de cada picada) para evacuar viruta |
| G84 | Roscado con macho (avance sincronizado con el husillo) |

En `G81 X20. Y20. Z-12. R2. F100.`, **Z** es el fondo del taladro y **R** el plano desde el que empieza a avanzar. **G98** retira al plano inicial entre taladros (para saltar amarres); **G99** solo hasta R (más rápido).

```widget
diagram
ciclo-g81
```

```widget
gcode-viewer
G21 G90 G17
G00 X0 Y0 Z20.
G98 G81 X20. Y20. Z-12. R2. F100.
X40.
X60.
G80
G00 Z20.
```

### Programa un patrón de taladros

Tras cambiar a la broca (T2), taladra **tres agujeros de 8 mm de profundidad** (fondo en Z−8) en X15, X30 y X45, todos en Y20, con un ciclo G81, plano R a 2 mm y F120. No olvides el corrector de longitud de la nueva herramienta antes de bajar.

```widget
gcode-viewer
@objetivo trayectoria
G21 G90 G17
T2 M06
S1500 M03
G00 X15. Y20.
(completa el programa)
@solucion
G21 G90 G17
T2 M06
S1500 M03
G00 X15. Y20.
G43 H2 Z20.
G99 G81 X15. Y20. Z-8. R2. F120.
X30.
X45.
G80
G00 Z50.
```

### Subprogramas

Las operaciones que se repiten (un patrón de taladros, un contorno en varias piezas) se escriben una vez en un subprograma que se llama con `M98 P…` y termina con `M99`. Menos líneas, menos errores de copia.
