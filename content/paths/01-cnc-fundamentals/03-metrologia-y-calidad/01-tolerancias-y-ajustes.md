---
slug: tolerancias-y-ajustes
title: Tolerancias y ajustes
summary: Cotas, tolerancias ISO y cómo encajan dos piezas.
order: 1
minutes: 8
---

## Ninguna pieza mide exactamente lo que dice el plano

Toda cota funcional lleva una **tolerancia**: el intervalo dentro del cual la pieza es válida. Una pieza "mala" (scrap) es la que queda fuera de ese intervalo en alguna característica.

### Formas de indicarla

- **Desviaciones explícitas**: `25 ±0,02` o `25 +0,05/0`.
- **Tolerancias ISO 286** (agujero-eje): `Ø20 H7`, `Ø20 g6`. La letra indica la posición respecto a la cota nominal y el número, el **grado IT** (amplitud). Para Ø20, IT7 son 21 µm.
- **Tolerancias generales** (ISO 2768-m, por ejemplo): se aplican a las cotas que no llevan tolerancia propia.
- **Tolerancias geométricas** (ISO 1101): planitud, perpendicularidad, posición, concentricidad… Controlan la forma y la orientación, no solo el tamaño.

### Ajustes

Cuando un eje entra en un agujero, la combinación de tolerancias define el **ajuste**:

| Ajuste | Ejemplo | Comportamiento |
| --- | --- | --- |
| Con juego | H7/g6 | Desliza o gira (guías, ejes de rodadura libre) |
| De transición | H7/k6 | Puede quedar con poco juego o poco apriete |
| Con apriete | H7/p6 | Se monta a presión o en caliente |

```widget
diagram
tolerancias-ajustes
```

```widget
exercise
pregunta: Un agujero Ø20 H7 tiene desviación inferior 0 y una tolerancia IT7 de 21 µm. ¿Cuál es el diámetro máximo admisible?
respuesta: 20.021
tolerancia: 0
unidad: mm
pista: H significa que la cota mínima es la nominal; suma la tolerancia en mm.
solucion: 20 + 0,021 = 20,021 mm (el mínimo es 20,000 mm).
```

### Por qué importa en el CNC

Una tolerancia de ±0,01 mm obliga a controlar el desgaste de la herramienta, la temperatura de la máquina y la medición. Una de ±0,2 mm, no. Pedir más precisión de la necesaria encarece la pieza sin mejorarla.
