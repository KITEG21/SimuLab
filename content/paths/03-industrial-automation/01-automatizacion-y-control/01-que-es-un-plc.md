---
slug: que-es-un-plc
title: ¿Qué es un PLC?
summary: El ciclo de scan y la lógica que controla la planta.
order: 1
minutes: 7
---

## Controladores lógicos programables

Un **PLC** (*Programmable Logic Controller*) es un ordenador industrial que lee entradas, ejecuta lógica y escribe salidas de forma cíclica y determinista.

### Ciclo de scan

1. **Leer entradas** (sensores, pulsadores, estados) y guardarlas en una imagen de proceso.
2. **Ejecutar el programa** sobre esa imagen.
3. **Actualizar salidas** (contactores, válvulas, señales).
4. **Diagnóstico y comunicaciones**.

El ciclo dura unos milisegundos y se repite sin fin. Esa repetición predecible es lo que hace al PLC adecuado para controlar máquinas.

```widget
diagram
scan-plc
```

En el peor caso, una entrada que cambia justo después de ser leída espera un ciclo completo hasta la lectura siguiente y otro hasta que se escribe la salida: el tiempo de respuesta máximo ronda **dos ciclos de scan más el filtro de la entrada**.

```widget
exercise
pregunta: Un PLC tiene un ciclo de scan de 12 ms y la entrada un filtro de 3 ms. ¿Cuál es el peor tiempo de respuesta entrada → salida?
respuesta: 27
tolerancia: 0
unidad: ms
pista: Dos ciclos de scan más el filtro.
solucion: 2 · 12 + 3 = 27 ms.
```

### Lenguajes (IEC 61131-3)

Diagrama de contactos (**LD**, *ladder*), bloques de función (**FBD**), texto estructurado (**ST**) y diagrama secuencial (**SFC**).

### PLC y CNC

El CNC controla trayectorias e interpolación de ejes. El PLC de la máquina (en Fanuc, el PMC) gobierna lo que rodea al mecanizado: puertas, cambiador de herramientas, refrigerante, transportador de viruta, engrase. En una célula, otro PLC coordina robots, cintas y máquinas.

### Ejemplo de lógica

```text
SI puerta_cerrada Y pieza_presente Y pulsador_marcha
ENTONCES permitir_ciclo
```

### Seguridad aparte

Las funciones de seguridad (paradas de emergencia, barreras, puertas con enclavamiento) no se confían a la lógica estándar: se implementan con **relés o PLC de seguridad** certificados según ISO 13849 o IEC 62061. La lógica estándar puede *leer* su estado, pero no sustituirla.

### Buenas prácticas

- Documentar variables y direcciones.
- Incluir diagnóstico y recuperación ante fallos.
- Versionar el programa del PLC como cualquier otro software.
