---
slug: sensores-y-actuadores
title: Sensores y actuadores
summary: Del mundo físico a la señal y de la señal al movimiento.
order: 2
minutes: 7
---

## Percibir y actuar

### Sensores discretos

Entregan un estado todo/nada:

- **Inductivos**: detectan metal sin contacto a pocos milímetros.
- **Capacitivos**: detectan casi cualquier material, incluidos líquidos y plásticos.
- **Fotoeléctricos**: barrera, réflex o difuso; distancias mayores.
- **Finales de carrera**: contacto mecánico, robustos y sencillos.

Son la base de los enclavamientos y de la detección de pieza.

### Sensores analógicos

Entregan un valor continuo: temperatura, presión, caudal, vibración. La señal más común es **4–20 mA**: 4 mA es el inicio de escala y 20 mA el final, así que 0 mA delata un cable roto. Un transmisor de 0–10 bar que marca 12 mA indica 5 bar.

```widget
exercise
pregunta: Un transmisor de temperatura de 0–150 °C (4–20 mA) marca 10 mA. ¿Qué temperatura indica?
respuesta: 56.25
tolerancia: 1
unidad: °C
pista: Valor = (I − 4) / 16 · rango.
solucion: (10 − 4) / 16 · 150 = 56,25 °C.
```

### Medida de posición

Los **encóders** (rotativos en los motores) y las **reglas ópticas** (lineales en los ejes) dicen al CNC dónde está cada eje. Las reglas miden la posición real de la mesa y eliminan los errores del husillo de bolas.

### Actuadores

- **Servomotores** con su accionamiento: movimiento controlado de los ejes.
- **Variadores de frecuencia**: velocidad de motores asíncronos (bombas, cintas).
- **Contactores**: conmutan la potencia de un motor a partir de una salida del PLC.
- **Cilindros y válvulas** neumáticas o hidráulicas: amarres, puertas, expulsores.

### Del sensor a la decisión

Una vibración creciente en el husillo puede indicar una herramienta desgastada. En la planta virtual verás cómo la vibración, la carga y la temperatura suben con el desgaste antes de que la herramienta rompa: son señales para decidir *antes* de la parada.
