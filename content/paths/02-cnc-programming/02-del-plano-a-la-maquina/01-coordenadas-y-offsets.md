---
slug: coordenadas-y-offsets
title: Ceros y correctores
summary: Cero de pieza, longitud y radio de herramienta, y desgaste.
order: 1
minutes: 11
---

## Referencias que lo cambian todo

Un programa correcto solo es seguro si la máquina sabe dónde está la pieza y cómo es cada herramienta.

### Cero de pieza (G54–G59)

Guarda la posición del cero de la pieza respecto al cero de máquina. Cada amarre puede tener el suyo: con dos mordazas en la mesa, G54 para una y G55 para la otra. Cambiar de G54 a G55 desplaza todo el programa.

```widget
diagram
cero-maquina-pieza
```

### Longitud de herramienta (G43 H)

Cada herramienta sobresale una longitud distinta del husillo. Se mide (con presetter, palpador de herramientas o tocando una referencia) y se guarda en el corrector **H**. `G43 H5` suma esa longitud para que la punta llegue a la cota programada. `G49` la cancela.

### Radio de herramienta (G41/G42 D)

La compensación de radio permite programar **el contorno de la pieza** y que el control desplace la trayectoria el radio real de la fresa:

- **G41**: herramienta a la izquierda del contorno, mirando en el sentido de avance.
- **G42**: a la derecha.
- **G40**: cancela.

La compensación se activa y se cancela en un **movimiento lineal de entrada y salida** fuera del contorno: el control necesita ese tramo para desplazarse el radio antes de tocar la pieza.

```widget
diagram
compensacion-radio
```

### Correctores de desgaste

Además de la geometría, el control guarda un **desgaste** para cada H y cada D. Si un contorno exterior sale 0,03 mm grande, se ajusta el desgaste de radio en −0,015 mm (la mitad, porque el error en diámetro es el doble del de radio) sin tocar el programa.

### Puesta a punto

1. Montar y apretar la pieza; comprobar que el amarre no interfiere con las trayectorias.
2. Localizar el cero de pieza con palpador o con un buscabordes y registrarlo en G54.
3. Medir la longitud de cada herramienta y registrarla.
4. Revisar que H y D coinciden con lo que pide el programa.
5. Simular, probar en vacío y mecanizar el primer artículo con precaución.

Un corrector equivocado provoca una colisión aunque el programa sea perfecto.

### Comprueba

```widget
exercise
pregunta: Un contorno exterior sale 0,04 mm grande en diámetro. ¿Cuánto cambias el desgaste de radio de la fresa? (con signo)
respuesta: -0.02
tolerancia: 0
unidad: mm
pista: El error en diámetro se reparte en dos lados. Si sobra material, la herramienta debe acercarse.
solucion: −0,04 / 2 = −0,02 mm.
```

```widget
exercise
pregunta: G54 tiene X-312.500. El programa manda G00 X40. ¿En qué X de máquina queda la herramienta?
respuesta: -272.5
tolerancia: 0
unidad: mm
pista: Posición de máquina = offset + cota programada.
solucion: −312,5 + 40 = −272,5.
```
