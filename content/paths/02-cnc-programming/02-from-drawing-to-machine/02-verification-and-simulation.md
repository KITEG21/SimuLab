---
slug: verification-and-simulation
title: Verificación y primer corte
summary: Simulación, prueba en vacío, bloque a bloque y primer artículo.
order: 2
minutes: 7
---

## Verificar no es opcional

### Simulación gráfica

El CAM o el propio control muestran la trayectoria y el material eliminado. Busca colisiones con el amarre, recorridos fuera de la pieza, entradas en rápido y profundidades excesivas.

### Prueba en vacío (*dry run*)

El control sustituye los avances programados por un avance de prueba regulable. Se suele combinar con un desplazamiento del cero en Z hacia arriba, para que el programa se ejecute **en el aire** y se pueda comprobar el orden de operaciones y los correctores sin cortar. No sustituye a la simulación completa.

### Bloque a bloque y overrides

En la primera ejecución real se activa **bloque a bloque** (el control ejecuta una línea y espera a que pulses Marcha) y se reducen los *overrides* de rápido y de avance. La mano, cerca de la parada de avance o de la parada de emergencia, y la vista, en la cota restante a recorrer que muestra el control.

### Checklist mínimo

- La versión del programa coincide con la revisión del plano.
- Todas las herramientas están montadas, medidas y con su corrector.
- El cero de pieza está registrado y comprobado.
- La trayectoria no colisiona con el amarre.
- Refrigerante y evacuación de viruta listos.
- Primer artículo medido completamente antes de la serie.

### En la planta virtual

Cada lote tiene un objetivo de piezas y una ventana planificada. Paradas, cambios de herramienta y piezas defectuosas se registran y alimentan el OEE, igual que en una fábrica.
