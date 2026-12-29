---
slug: telemetry-and-alarms
title: Telemetría y alarmas
summary: Vigilancia de estado y alarmas que piden una acción.
order: 3
minutes: 8
---

## Telemetría

La telemetría es la medición continua de variables: revoluciones, temperatura, vibración, carga, contadores, estados.

### Buenas prácticas

- Muestrear con una frecuencia justificada por la dinámica de la variable.
- Incluir siempre marca de tiempo y unidad.
- Filtrar y agregar en el edge para no saturar la red.
- Guardar histórico para tendencias y auditoría.
- Versionar el esquema de los mensajes.

### Vigilancia de estado

Muchas averías avisan antes de ocurrir. En el mecanizado, una herramienta que se gasta **aumenta la vibración, la carga del husillo y la temperatura**. Como referencia de severidad se usan las zonas de ISO 10816-1 para máquinas pequeñas (clase I); la norma fue sustituida en 2016 por ISO 20816-1, que conserva el mismo sistema de zonas A–D y recoge estos límites como valores orientativos:

| Zona | Velocidad RMS | Interpretación |
| --- | --- | --- |
| A | ≤ 0,71 mm/s | Máquina nueva o recién revisada |
| B | ≤ 1,8 mm/s | Aceptable sin restricciones |
| C | ≤ 4,5 mm/s | No apta a largo plazo: planificar intervención |
| D | > 4,5 mm/s | Riesgo de daño |

En la planta virtual la vibración del husillo crece con el desgaste real de la herramienta. Como cada herramienta tiene su propia vida, el contador de **piezas desde el último cambio** solo orienta: dos herramientas pueden llegar a zona C con 15 o con 30 piezas. La señal que avisa a tiempo es la vibración.

### Alarmas

Según ISA-18.2, una alarma es una indicación que **exige una respuesta del operario**. Si no hay nada que hacer, no es una alarma: es un evento o un mensaje informativo y se registra como tal. Cada alarma define código, prioridad, mensaje, causa probable y **acción esperada**.

En la plataforma verás dos niveles:

- **Aviso** (*Warning*): la máquina sigue produciendo, pero hay que actuar pronto (por ejemplo, vibración alta → cambiar herramienta).
- **Crítica**: la máquina se ha detenido y requiere intervención.

### Ciclo de vida

1. La condición aparece y la alarma se activa.
2. El operario la **reconoce**.
3. Se corrige la causa.
4. La condición desaparece y la alarma vuelve a normal.

Una alarma puede volver a normal antes de ser reconocida; el registro conserva ambos hechos.

### Avalancha de alarmas

Demasiadas alarmas hacen que el operario ignore las importantes. Se eliminan duplicados, se priorizan y se revisan las más frecuentes con un Pareto.
