---
slug: oee-y-kpis
title: OEE y las seis grandes pérdidas
summary: Disponibilidad, rendimiento y calidad, y dónde se pierde cada punto.
order: 4
minutes: 14
---

## Overall Equipment Effectiveness

El **OEE** mide qué parte del tiempo planificado se convierte en piezas buenas al ritmo ideal:

```text
Disponibilidad = Tiempo operativo / Tiempo de producción planificado
Rendimiento    = (Tiempo de ciclo ideal × Piezas totales) / Tiempo operativo
Calidad        = Piezas buenas / Piezas totales
OEE            = Disponibilidad × Rendimiento × Calidad
```

### Tiempos

- **Tiempo de producción planificado**: el tiempo que el equipo tiene asignado a producir, sin contar las paradas planificadas (mantenimiento preventivo, descansos programados).
- **Tiempo operativo**: lo anterior menos las paradas no planificadas.
- **Ciclo ideal**: el ciclo más rápido que admite el proceso. Si alguien mide "rendimientos" del 110 %, el ciclo ideal está mal definido.

### Ejemplo

- Ventana de 120 min (7200 s), con 600 s de mantenimiento planificado.
- 600 s de paradas no planificadas → tiempo operativo 6000 s.
- Ciclo ideal 6 s; 900 piezas, 873 buenas.

```text
Disponibilidad = 6000 / 6600     ≈ 90,9 %
Rendimiento    = (6 · 900) / 6000 = 90 %
Calidad        = 873 / 900        = 97 %
OEE            = 0,909 · 0,90 · 0,97 ≈ 79,4 %
```

```widget
diagram
oee-tiempos
```

### Las seis grandes pérdidas

| Factor | Pérdida | Ejemplo |
| --- | --- | --- |
| Disponibilidad | Averías | Rotura de herramienta, fallo del husillo |
| Disponibilidad | Paradas no planificadas | Falta de material, esperas, ausencia de operario |
| Disponibilidad | Preparación y ajustes | Cambio de serie, cambio de herramienta, reglajes |
| Rendimiento | Microparadas | Atascos de viruta de pocos segundos que nadie registra |
| Rendimiento | Velocidad reducida | Trabajar por debajo de la Vc o del avance de referencia |
| Calidad | Defectos de proceso | Scrap y retrabajos durante la serie |
| Calidad | Pérdidas de arranque | Piezas malas hasta estabilizar la máquina |

(La clasificación original de Nakajima agrupa las paradas no planificadas que no son averías dentro de *preparación y ajustes* o de *microparadas*; muchas plantas las separan, como aquí.)

Clasificar cada parada por su causa (lo harás en la vista de operario) es lo que permite construir un Pareto de pérdidas y atacar la mayor.

### Comprueba

```widget
exercise
pregunta: Turno de 8 h con 30 min de descanso programado y 45 min de averías. ¿Qué disponibilidad resulta? (en %)
respuesta: 90
tolerancia: 1
unidad: %
pista: Tiempo planificado = 480 − 30 min. Tiempo operativo = planificado − averías.
solucion: (450 − 45) / 450 = 405 / 450 = 90 %.
```

```widget
exercise
pregunta: Ciclo ideal 30 s. En 405 min operativos se fabricaron 700 piezas. ¿Cuál es el rendimiento? (en %)
respuesta: 86.4
tolerancia: 1
unidad: %
pista: Rendimiento = ciclo ideal · piezas / tiempo operativo (en las mismas unidades).
solucion: 30 · 700 = 21 000 s = 350 min; 350 / 405 ≈ 86,4 %.
```

### Cómo se mide en la planta virtual

El OEE de cada orden se calcula **sobre el tiempo que la orden ha ocupado la máquina** (desde el arranque hasta ahora o hasta el cierre, sin contar las pausas). El valor en vivo describe cómo va la orden en ese momento, y una orden que termina antes de su ventana no se penaliza por un tiempo que ya no necesita.

El ciclo ideal de cada máquina corresponde a la **velocidad de corte y el avance máximos del catálogo (130 %)**. Con los dos al 100 % el rendimiento ronda el 69 %. Subir la velocidad lo mejora, pero desgasta antes la herramienta: más scrap (calidad) y más cambios o roturas (disponibilidad). Subir el avance desgasta menos, pero al 130 % el acabado supera el límite del plano y aparecen rechazos. El OEE alto sale de equilibrar los tres factores, no de exprimir uno.

Las sesiones se pueden acelerar (×2, ×5, ×10): el OEE se mide en el tiempo del simulador, así que el resultado no depende de la velocidad de simulación.

Como referencia, se suele citar un 85 % como OEE de "clase mundial" en fabricación discreta. Más importante que el número es usarlo para preguntar dónde se pierde el tiempo.
