---
slug: que-es-un-dms
title: Qué es un DMS
summary: Los tres sistemas que gobiernan una planta digital.
order: 1
minutes: 4
---

## Digital Manufacturing System

Un **DMS** agrupa los sistemas que planifican, ejecutan y miden la fabricación. En esta plataforma trabajas con tres módulos:

| Módulo | Pregunta que responde | Datos que maneja |
| --- | --- | --- |
| **MES** | ¿Qué se fabrica ahora y cómo va? | Órdenes de fabricación, estaciones, piezas buenas y scrap |
| **OEE** | ¿Con qué eficiencia producen las máquinas? | Disponibilidad, rendimiento, calidad |
| **WMS** | ¿Hay material donde se necesita? | Stock en almacén y en línea, recepciones, picking |

### Por qué se integran

Ningún módulo funciona aislado: si el WMS no abastece la línea, la máquina se detiene y el MES retrasa la orden; esa parada aparece como pérdida de disponibilidad en el OEE.

### Dónde encaja

En la pirámide ISA-95 estos sistemas viven en el nivel 3 (gestión de operaciones), entre el ERP, que decide qué se vende y qué se compra, y el control de planta (PLC, SCADA), que mueve las máquinas. El MES traduce el plan del ERP en órdenes concretas para cada estación y devuelve lo que realmente pasó: piezas, tiempos, paradas y consumos.

```widget
diagram
isa95
```

### Un ejemplo de cadena

1. El ERP planifica 500 soportes para el viernes.
2. El MES crea la orden y la libera en la fresadora cuando hay capacidad.
3. El WMS reserva el material y prepara el picking hacia la línea.
4. La fresadora consume material de la línea y el MES cuenta piezas buenas y scrap.
5. El OEE muestra cuánto del tiempo asignado se convirtió en piezas buenas.

> Los tiempos y parámetros del simulador son didácticos.
