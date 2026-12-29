---
slug: cam-y-estrategias
title: CAM y estrategias de mecanizado
summary: Del modelo 3D al programa: estrategias de desbaste y acabado, adelgazamiento de viruta, altura de cresta y postprocesador.
order: 3
minutes: 20
---

## Cuando las trayectorias no se escriben a mano

Una cajera con islas o una superficie de molde tienen miles de puntos: nadie las programa a mano. El **CAM** calcula las trayectorias sobre el modelo 3D y un **postprocesador** las traduce al dialecto concreto del control (Fanuc, Siemens, Heidenhain…) y de la máquina (ejes, límites, cambio de herramienta).

### El flujo de trabajo

1. **Modelo y bruto**: la pieza final y el material de partida.
2. **Sistema de coordenadas**: el mismo cero de pieza que usará el operario.
3. **Herramientas**: biblioteca con geometría real (diámetro, longitud libre, radio de punta) y portaherramientas, para detectar colisiones.
4. **Operaciones**: desbaste, semiacabado y acabado, cada una con su estrategia y parámetros.
5. **Simulación** con eliminación de material y detección de colisiones.
6. **Postprocesado** y revisión del código: primeras líneas, cambios de herramienta y cierre.

### Desbaste: carga constante

El desbaste clásico (pasadas paralelas o *offset* del contorno) hace entrar la fresa con todo el diámetro en las esquinas: la carga se dispara y la herramienta sufre. Las estrategias **adaptativas o trocoidales** (*HSM*, *Dynamic*, *Adaptive*, según el fabricante del CAM) mantienen constante el ángulo de contacto:

- **ae pequeño** (5–15 % del diámetro) y **ap grande** (toda la longitud de corte).
- Avances altos, porque la viruta es fina.
- Se usa todo el filo y no solo la punta: la herramienta dura más y el caudal de viruta Q sube.

### Adelgazamiento de viruta

Con un ancho de corte pequeño, el filo apenas entra en el material y la viruta real es mucho más fina que el avance por diente programado. Para ae menor que la mitad del diámetro:

```text
hex = fz · √(1 − (1 − 2·ae/D)²)
```

Con una fresa de Ø10 y ae = 1 mm, hex = 0,6 · fz. Si el catálogo pide una viruta de 0,05 mm, hay que programar fz ≈ 0,083 mm: con 0,05 el filo frotaría y se gastaría antes.

### Acabado 3D y altura de cresta

Una fresa de punta esférica deja entre pasada y pasada una pequeña cresta. Su altura depende del radio R de la fresa y del paso lateral s:

```text
h = R − √(R² − (s/2)²)  ≈  s² / (8·R)
```

Con una esférica de Ø10 (R = 5) y s = 0,5 mm, h ≈ 0,006 mm. Reducir el paso a la mitad divide la cresta entre cuatro, pero duplica el tiempo: el acabado se decide por la rugosidad que pide el plano.

### Tolerancia del CAM

El CAM aproxima las curvas con segmentos rectos. La **tolerancia de cálculo** (por ejemplo, 0,01 mm) fija cuánto se pueden separar de la superficie. Muy grande, la pieza sale facetada; muy pequeña, el programa crece y el control puede no procesar los bloques a tiempo, con lo que el avance real cae.

### Revisar lo que sale del postprocesador

- La cabecera de seguridad, el cero y las unidades.
- Que cada cambio de herramienta lleva su corrector de longitud.
- Que no hay avances desmesurados ni rápidos dentro del material.
- Que el programa termina con la máquina en una posición segura.

El CAM no sustituye al criterio: una estrategia mal elegida produce un programa perfectamente válido que rompe herramientas.

### Comprueba

```widget
exercise
pregunta: Acabas con una esférica de Ø8 mm (R = 4) y quieres una cresta de 0,01 mm. ¿Qué paso lateral s programas? Usa h ≈ s² / (8·R).
respuesta: 0.566
tolerancia: 2
unidad: mm
pista: Despeja s = √(8 · R · h).
solucion: s = √(8 · 4 · 0,01) = √0,32 ≈ 0,566 mm.
```

```widget
exercise
pregunta: Fresa de Ø10 mm con ae = 1 mm. El catálogo pide un espesor de viruta de 0,06 mm. ¿Qué fz programas?
respuesta: 0.1
tolerancia: 2
unidad: mm/diente
pista: Con ae = 1 y D = 10, el factor √(1 − (1 − 2·ae/D)²) vale 0,6. fz = hex / factor.
solucion: fz = 0,06 / 0,6 = 0,10 mm por diente.
```
