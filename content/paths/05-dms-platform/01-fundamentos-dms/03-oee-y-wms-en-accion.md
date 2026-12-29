---
slug: oee-y-wms-en-accion
title: OEE y WMS en acción
summary: Por qué un picking tardío arruina la disponibilidad.
order: 3
minutes: 12
---

## Del almacén al OEE

Crea una orden grande (por ejemplo **60 unidades** del soporte de aluminio), libérala en la fresadora y sube la velocidad: la línea solo tiene material para unas 25 piezas.

1. La máquina consume el material de línea y se detiene: estado **Sin material**.
2. La parada cuenta como tiempo no operativo y **baja la disponibilidad**.
3. Pulsa **Reabastecer línea** en el aviso (o ve a **WMS** y haz *picking* manual) y comprueba cómo reanuda.
4. Compara el OEE antes y después en la pestaña **OEE**.

### Fórmula

```text
Disponibilidad = tiempo operando / (tiempo operando + paradas)   (sobre el tiempo con orden asignada)
Rendimiento    = (ciclo ideal × piezas) / tiempo operando
Calidad        = piezas buenas / piezas totales
OEE            = Disponibilidad × Rendimiento × Calidad
```

### Estrategias

- **Punto de pedido**: pedir antes de llegar a cero.
- **Lotes de picking** ajustados al consumo de la orden.
- **Mantenimiento**: las averías también restan disponibilidad.

Un buen OEE empieza muchas veces en el almacén, no en la máquina.

### Comprueba

```widget
exercise
pregunta: Una estación ha operado 1400 s y ha estado parada sin material 350 s mientras tenía la orden asignada. ¿Qué disponibilidad tiene? (en %)
respuesta: 80
tolerancia: 0
unidad: %
pista: Disponibilidad = tiempo operando / (operando + paradas).
solucion: 1400 / 1750 = 80 %.
```
