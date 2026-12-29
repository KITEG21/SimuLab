---
slug: cuatro-y-cinco-ejes
title: Mecanizado en 4 y 5 ejes
summary: Ejes rotativos, configuraciones de máquina, 3+2 con plano inclinado y 5 ejes continuos con TCP.
order: 4
minutes: 18
---

## Más ejes, menos amarres

Una fresadora de 3 ejes solo ataca la pieza desde arriba. Cada cara nueva exige desmontar, girar y volver a referenciar, y cada amarre añade error. Los ejes rotativos permiten orientar la pieza o la herramienta y mecanizar varias caras en un solo amarre.

### Los ejes rotativos

Según ISO 841, **A gira alrededor de X, B alrededor de Y y C alrededor de Z**. El sentido positivo sigue la regla de la mano derecha: con el pulgar en el sentido positivo del eje lineal, los dedos indican el giro positivo.

```widget
diagram
cinco-ejes
```

### Configuraciones de máquina

| Configuración | Ejes rotativos | Puntos fuertes | Limitaciones |
| --- | --- | --- | --- |
| Mesa-mesa (mesa basculante) | A + C o B + C en la mesa | Rígida, compacta, buena para piezas pequeñas | La pieza debe caber y pesar poco |
| Cabezal-cabezal | B + C en el cabezal | Piezas grandes y pesadas que no se mueven | Cabezal más complejo y menos rígido |
| Mesa-cabezal | Uno en la mesa y otro en el cabezal | Compromiso entre ambas | Cinemática más difícil de programar a mano |

Un **cuarto eje** (normalmente A, con un divisor sobre la mesa) ya permite mecanizar todas las caras laterales de una pieza alargada.

### 3+2: posicionado

Los ejes rotativos **se colocan y se bloquean**; después se mecaniza en 3 ejes sobre un plano inclinado. El control define un sistema de coordenadas sobre ese plano: en Fanuc, `G68.2` (plano inclinado) y `G53.1` (orientar la herramienta perpendicular a él); en Siemens, `CYCLE800`; en Heidenhain, `PLANE SPATIAL`. Así se programan las cotas del plano como si la cara estuviera horizontal.

Es la forma más usada de los 5 ejes: más rígida, sencilla de verificar y suficiente para piezas prismáticas con caras inclinadas.

### 5 ejes continuos y TCP

En **5 ejes continuos** los rotativos se mueven durante el corte (álabes, impulsores, moldes con paredes profundas). Al girar la herramienta, su punta se desplazaría si el control no compensara: la función **TCP** (*Tool Center Point*: `G43.4` en Fanuc, `TRAORI` en Siemens, `M128` o `FUNCTION TCPM` en Heidenhain) recalcula los ejes lineales para que la punta siga la trayectoria programada sea cual sea la orientación.

Estos programas siempre salen del CAM, y la simulación con el modelo real de la máquina (cabezal, mesa, amarres) es obligatoria: las colisiones aparecen donde un programa de 3 ejes nunca llegaría.

### Por qué compensa

- **Menos amarres**: menos tiempo de preparación y menos error acumulado entre caras.
- **Herramientas más cortas**: inclinando la herramienta se alcanzan zonas profundas sin alargarla. La flexión de una herramienta en voladizo crece con el **cubo** de su longitud: reducirla un tercio deja la flexión en menos de un tercio.
- **Mejor corte** con fresas esféricas: inclinando unos grados se evita cortar con el centro de la fresa, donde la velocidad de corte es casi cero.

### Riesgos

- Colisiones del cabezal o del portaherramientas con la pieza y los amarres.
- **Singularidades**: orientaciones en las que un eje rotativo tendría que girar de golpe 180° (por ejemplo, herramienta casi vertical en una mesa A + C).
- Errores de cinemática: el control debe conocer con precisión los centros de giro; se calibran periódicamente.

### Comprueba

```widget
exercise
pregunta: Gracias al 3+2 puedes acortar la longitud libre de una fresa de 60 a 40 mm. La flexión es proporcional a L³. ¿Qué porcentaje de la flexión inicial queda?
respuesta: 29.6
tolerancia: 2
unidad: %
pista: Calcula (40 / 60)³.
solucion: (40 / 60)³ = 0,296: queda un 29,6 % de la flexión, menos de un tercio.
```

```widget
exercise
pregunta: Una pieza prismática necesita mecanizar 5 caras. En 3 ejes cada cara exige un amarre; en 5 ejes, un solo amarre basta para las cinco. Si cada amarre extra cuesta 12 minutos, ¿cuántos minutos de preparación ahorras por pieza?
respuesta: 48
tolerancia: 0
unidad: min
pista: Compara 5 amarres con 1.
solucion: (5 − 1) · 12 = 48 minutos por pieza.
```
