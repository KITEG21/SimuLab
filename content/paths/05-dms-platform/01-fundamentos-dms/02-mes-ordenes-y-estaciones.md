---
slug: mes-ordenes-y-estaciones
title: MES: órdenes y estaciones
summary: Crear, liberar y seguir una orden de fabricación.
order: 2
minutes: 10
---

## Del plan a la ejecución

Una **orden de fabricación (OF)** indica qué producto, cuántas unidades y en qué estación. Su ciclo de vida es *Planificada → En curso → Completada*.

### Practica

1. Pulsa **Iniciar**.
2. En **MES**, libera la orden `OF-001` en la fresadora.
3. Observa el progreso, las piezas buenas y el scrap.

```widget
simulator
dms-platform
```

### Qué fijarte

- Cada pieza consume materiales de la **línea**, no del almacén.
- Una orden se completa al alcanzar las piezas *buenas* objetivo: el scrap obliga a fabricar más.
- Una estación solo atiende una orden a la vez.

### Comprueba

```widget
exercise
pregunta: Una orden pide 40 piezas buenas y el proceso tiene un 5 % de scrap. ¿Cuántas piezas habrá que fabricar, aproximadamente? (redondea hacia arriba)
respuesta: 43
tolerancia: 0
unidad: piezas
pista: Buenas = fabricadas · 0,95. Despeja las fabricadas.
solucion: 40 / 0,95 ≈ 42,1 → 43 piezas.
```
