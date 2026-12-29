---
slug: herramientas-de-mecanizado
title: Herramientas de mecanizado
summary: Materiales, geometrías, recubrimientos y desgaste.
order: 1
minutes: 9
---

## La herramienta correcta

La herramienta determina la calidad superficial, la productividad y el coste por pieza. Dos materiales dominan el mecanizado:

### Acero rápido (HSS)

Tenaz y económico. Se usa en brocas, machos de roscar y trabajos a baja velocidad. Pierde dureza por encima de unos 550–600 °C, así que admite velocidades de corte bajas.

### Metal duro (carburo de tungsteno)

Mucho más duro y resistente al calor: admite velocidades de corte varias veces mayores que el HSS. Es más frágil ante impactos y vibraciones, por lo que exige una máquina y una sujeción rígidas. Es el material habitual de las plaquitas y de las fresas enterizas modernas.

### Geometría y recubrimientos

- **Número de filos**: más filos permiten más avance por minuto, pero dejan menos espacio para la viruta. En aluminio se usan 2–3 filos; en acero, 4 o más.
- **Ángulo de hélice**: ayuda a evacuar la viruta y suaviza la entrada del filo.
- **Recubrimientos** (TiN, TiAlN, AlCrN, DLC): reducen fricción y desgaste. TiAlN funciona bien en acero en seco; DLC en aluminio.
- **Radio de punta**: un radio mayor mejora el acabado y la resistencia del filo, pero aumenta las fuerzas y la tendencia a vibrar.

### Desgaste y vida útil

El filo se desgasta por abrasión, adhesión (filo recrecido), difusión a alta temperatura y astillado. Las señales de desgaste son **más vibración y ruido, más carga en el husillo, más temperatura, peor acabado y cotas que se desvían**.

La vida de la herramienta depende sobre todo de la velocidad de corte. La **ecuación de Taylor** lo resume:

```text
Vc · Tⁿ = C
```

donde `T` es la vida en minutos y `n` vale aproximadamente 0,1–0,15 en HSS y 0,2–0,3 en metal duro. Con n = 0,25, subir Vc un 20 % reduce la vida a la mitad (1,2⁻⁴ ≈ 0,48).

La forma **extendida** incluye el avance: `Vc · Tⁿ · fᵃ = C`, con `a` del orden de 0,5. Como `a` es menor que 1, subir el avance consume mucha menos vida que subir la velocidad: por eso la regla de taller es *sube primero el avance y después la velocidad*.

### La vida no es un número fijo

Dos plaquitas del mismo lote no duran lo mismo: el material de la pieza varía, el amarre vibra distinto, el filo trae microdefectos. La dispersión típica es de un ±20–50 % alrededor de la vida media. Por eso cambiar "cada N piezas" obliga a quedarse corto (se tira vida útil) o a arriesgarse a la rotura, y las plantas que pueden permitírselo vigilan la **carga y la vibración** de cada herramienta.

```widget
exercise
pregunta: Con metal duro (n = 0,25) bajas la Vc un 10 %. ¿Cuánto dura ahora la herramienta respecto a antes? Responde en %.
respuesta: 152
tolerancia: 3
unidad: %
pista: T ∝ Vc^(−1/n) = Vc⁻⁴. Calcula 0,9⁻⁴.
solucion: 0,9⁻⁴ ≈ 1,52: la herramienta dura un 52 % más (152 % de la vida inicial).
```
