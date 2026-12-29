---
slug: parametros-de-corte
title: Parámetros de corte
summary: Velocidad de corte, avance, profundidad y la decisión entre rapidez y vida de herramienta.
order: 2
minutes: 16
---

## Los parámetros que eliges

### Velocidad de corte (Vc)

Velocidad relativa entre el filo y el material, en **m/min**. Depende del material de la pieza y del de la herramienta; el fabricante la da en su catálogo como un rango.

### Avance (f, fz)

En torneado y taladrado se da por revolución (**f**, mm/rev). En fresado, por diente (**fz**, mm/diente). El avance fija el espesor de la viruta: demasiado poco frota y desgasta; demasiado, rompe el filo.

### Profundidad y ancho de corte (ap, ae)

**ap** es la profundidad axial y **ae** el ancho radial. Más material por pasada aumenta la productividad, pero también la fuerza, la potencia necesaria y la vibración.

### Fórmulas de referencia

```text
n (rpm)    = 1000 · Vc / (π · D)
F (mm/min) = n · fz · z        (fresado)
F (mm/min) = n · f             (torneado y taladrado)
Q (cm³/min) = ap · ae · F / 1000   (caudal de viruta en fresado)
```

En fresado `D` es el diámetro de la fresa; en torneado, el diámetro de la pieza en ese punto.

### Ejemplo

Fresa de metal duro de Ø10 mm y 4 dientes en acero, Vc = 180 m/min, fz = 0,05 mm:

```text
n = 1000 · 180 / (π · 10) ≈ 5730 rpm
F = 5730 · 0,05 · 4 ≈ 1146 mm/min
```

Si la máquina solo llega a 5000 rpm, la velocidad real baja a π · 10 · 5000 / 1000 ≈ 157 m/min.

### Ejemplo de torneado

Cilindrado de un eje de Ø50 mm en acero con plaquita de metal duro, Vc = 200 m/min y f = 0,25 mm/rev a lo largo de 120 mm:

```text
n = 1000 · 200 / (π · 50) ≈ 1273 rpm
F = n · f = 1273 · 0,25 ≈ 318 mm/min
t = 120 / 318 ≈ 0,38 min ≈ 23 s
```

### Avance y rugosidad

El avance deja surcos en la superficie. En torneado, la geometría de la punta da una rugosidad teórica:

```text
Rt (µm) ≈ f² / (8 · rε) · 1000       altura pico-valle (f en mm/rev, rε en mm)
Ra (µm) ≈ f² / (32 · rε) · 1000      rugosidad media, aproximadamente Rt / 4
```

Con f = 0,2 mm/rev y rε = 0,8 mm: Rt ≈ 6,3 µm y Ra ≈ 1,6 µm. En la práctica el Ra medido es algo mayor por vibraciones y filo recrecido. Lo importante es la forma: **doblar el avance cuadruplica la rugosidad**. Por eso el acabado (la cota Ra del plano) pone techo al avance.

### Comprueba

```widget
exercise
pregunta: Calcula las rpm para una fresa de Ø12 mm con Vc = 150 m/min.
respuesta: 3979
tolerancia: 1
unidad: rpm
pista: n = 1000 · Vc / (π · D). No olvides π.
solucion: n = 1000 · 150 / (π · 12) ≈ 3979 rpm.
```

```widget
exercise
pregunta: Esa fresa tiene 4 dientes y trabaja con fz = 0,06 mm. ¿Qué avance de mesa F programas? Usa 3979 rpm.
respuesta: 955
tolerancia: 1
unidad: mm/min
pista: F = n · fz · z.
solucion: F = 3979 · 0,06 · 4 ≈ 955 mm/min.
```

```widget
exercise
pregunta: Si con f = 0,2 mm/rev tienes Ra = 1,6 µm, ¿qué Ra esperas con f = 0,3 mm/rev?
respuesta: 3.6
tolerancia: 3
unidad: µm
pista: Ra crece con el cuadrado del avance: multiplica por (0,3 / 0,2)².
solucion: 1,6 · (0,3 / 0,2)² = 1,6 · 2,25 = 3,6 µm.
```

### Concordancia y oposición

- **En concordancia** (*climb*): la fresa gira en el mismo sentido en que avanza la pieza; la viruta empieza gruesa y termina fina. Da mejor acabado y más vida de herramienta, y es lo habitual en CNC (husillos de bolas sin holgura). Con husillo a derechas (M03), la compensación G41 produce fresado en concordancia.
- **En oposición** (*conventional*): la viruta empieza fina y el filo roza antes de cortar. Se reserva para superficies con costra dura o máquinas con holgura.

```widget
diagram
concordancia-oposicion
```

### Pruébalo

Cambia el material de la herramienta, el material de la pieza, el diámetro y los dientes. Observa cómo se limita la velocidad si superas las rpm de la máquina.

```widget
cutting-calculator
```

### Rapidez, vida de herramienta y acabado

En la **planta virtual** eliges, para cada lote, la velocidad de corte y el avance entre el 70 % y el 130 % de los valores nominales del catálogo. En la vista de la máquina verás el programa de la pieza con la S y la F que resultan de tu elección. El modelo aplica lo visto en esta lección:

- El tiempo de corte es proporcional a 1 / (Vc · f). El **ciclo ideal** del OEE corresponde a los dos al 130 %; con los dos al 100 % el rendimiento máximo ronda el 69 %.
- El desgaste por pieza crece con **Vc³** y solo linealmente con **f** (Taylor extendido): subir la velocidad del 100 al 130 % multiplica el desgaste por 2,2; subir el avance lo mismo, por 1,3.
- La rugosidad crece con **f²**. Con el avance al 130 % se supera el Ra 3,2 µm del plano y aparecen piezas rechazadas por acabado; al 115 % todavía no.
- Cada herramienta tiene su propia vida (dispersión de ±25 %): el contador de piezas orienta, pero la vibración es la que dice cuándo cambiarla.

Encontrar la combinación de velocidad, avance y momento de cambio es exactamente el problema que resuelven los técnicos de proceso.

> Los valores de la calculadora son orientativos. En una máquina real se parte del catálogo de la herramienta y se ajusta según rigidez, sujeción y refrigeración.
