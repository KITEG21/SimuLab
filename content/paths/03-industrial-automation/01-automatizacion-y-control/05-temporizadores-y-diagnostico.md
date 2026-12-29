---
slug: temporizadores-y-diagnostico
title: Temporizadores, contadores y diagnóstico
summary: TON, TOF y CTU, y cómo localizar una avería leyendo la tabla de entradas y salidas.
order: 5
minutes: 15
---

## Cuando el tiempo y la cuenta importan

La lógica combinacional decide con lo que pasa *ahora*. Muchas funciones de una máquina dependen de lo que pasó antes: esperar a que la presión se estabilice, dejar girar un ventilador tras parar, contar piezas para cerrar una caja. Para eso están los temporizadores y los contadores de IEC 61131-3.

### Temporizadores

| Bloque | Nombre | Comportamiento |
| --- | --- | --- |
| **TON** | Retardo a la conexión | La salida Q se activa cuando la entrada lleva PT segundos activa. Si la entrada cae antes, vuelve a cero |
| **TOF** | Retardo a la desconexión | Q se activa con la entrada y se mantiene PT segundos después de que caiga |
| **TP** | Impulso | Al activarse la entrada, Q da un pulso de duración PT fijo |

El simulador de la lección anterior usa un **TON**: la bomba de taladrina arranca 3 s después del husillo. Un **TOF** serviría para lo contrario, por ejemplo mantener el extractor de niebla de aceite 30 s después de parar.

Un temporizador cuenta **ciclos de scan**: su resolución nunca es mejor que el tiempo de ciclo. Con un ciclo de 10 ms, un TON de 3 s termina entre 3,00 y 3,01 s después.

### Contadores

Un **CTU** (contador ascendente) suma 1 en cada **flanco de subida** de su entrada (cuando pasa de 0 a 1), no mientras vale 1. Su salida Q se activa al llegar al valor de preselección PV, y una entrada de reset lo pone a cero. Si se contara el nivel en vez del flanco, una pieza que tarda 200 ms en pasar por delante de un sensor con un ciclo de 10 ms contaría 20 veces.

### Diagnosticar con la tabla de E/S

Cuando una máquina «no hace lo que debe», el método es siempre el mismo:

1. **¿Llega la señal al PLC?** Mira la entrada en el campo y en la imagen de proceso. Si el sensor está activo pero la entrada no, el problema está en el cableado, el sensor o la tarjeta.
2. **¿El programa la usa como se espera?** Sigue el escalón en línea: qué contacto no deja pasar la corriente.
3. **¿Sale la orden?** Si la bobina vale 1 pero el actuador no se mueve, el fallo está después del PLC: relé, contactor, válvula, fusible.

Cambiar el programa es lo último: la mayoría de averías de una máquina que ya funcionaba son de campo, no de lógica.

### Practica el diagnóstico

Vuelve al simulador y carga cada escenario con fallo. Antes de tocar las casillas del programa, describe el síntoma y localiza el contacto culpable con la tabla:

```widget
simulator
plc-ladder
```

| Síntoma | Pregunta que lo resuelve |
| --- | --- |
| El husillo para al soltar MARCHA | ¿Hay una rama que mantenga el escalón cuando MARCHA vale 0? |
| El husillo no arranca nunca | ¿Qué contacto en serie no deja pasar con PARO en reposo? |
| Arranca con la puerta abierta | ¿Qué condición falta en serie? |

### Comprueba

```widget
exercise
pregunta: Un TON con PT = 2,5 s se evalúa en un PLC con un ciclo de scan de 50 ms. ¿Cuántos ciclos con la entrada activa necesita como mínimo para activar Q?
respuesta: 50
tolerancia: 0
unidad: ciclos
pista: Divide el tiempo de preselección entre el tiempo de ciclo.
solucion: 2500 ms / 50 ms = 50 ciclos.
```

```widget
exercise
pregunta: Un CTU con PV = 24 cuenta piezas para cerrar cajas. Han pasado 100 piezas desde el último reset y el contador se reinicia al cerrar cada caja. ¿Cuántas piezas lleva la caja que se está llenando?
respuesta: 4
tolerancia: 0
unidad: piezas
pista: Cada 24 piezas se cierra una caja y el contador vuelve a cero.
solucion: 100 = 4 · 24 + 4: se han cerrado 4 cajas y la quinta lleva 4 piezas.
```
