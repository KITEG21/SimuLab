---
slug: instrumentos-de-medida
title: Instrumentos de medida
summary: Calibre, micrómetro, comparador y la regla 10:1.
order: 2
minutes: 10
---

## Medir bien antes de corregir

### Instrumentos habituales en taller

| Instrumento | Resolución típica | Uso |
| --- | --- | --- |
| Calibre (pie de rey) | 0,02–0,01 mm | Medidas exteriores, interiores y profundidades rápidas |
| Micrómetro | 0,01–0,001 mm | Diámetros y espesores con tolerancias estrechas |
| Comparador / reloj | 0,01–0,001 mm | Desviaciones relativas, centrado, planitud |
| Calibres pasa/no pasa | — | Control rápido en serie |
| Máquina de medir por coordenadas (MMC) | ≈ 0,001 mm | Geometría completa y tolerancias geométricas |

### Regla 10:1

Como regla práctica, la resolución del instrumento debe ser al menos **diez veces menor que la tolerancia** que se controla. Para `25 ±0,02` (0,04 mm de tolerancia) hace falta un instrumento de 0,004 mm o mejor: un micrómetro de 0,001 mm, no un calibre de 0,01 mm.

### Fuentes de error

- **Temperatura**: la referencia es 20 °C (ISO 1). Una pieza de acero de 100 mm crece unos 11 µm por cada 10 °C.
- **Fuerza de medición y operador**: dos personas pueden medir distinto. Los estudios **R&R** cuantifican la repetibilidad y la reproducibilidad del sistema de medida.
- **Calibración**: los instrumentos se verifican periódicamente contra patrones trazables.

### Resolución no es exactitud

Un calibre digital que muestra 0,01 mm puede tener un error de ±0,02 mm. La pantalla dice cuántos decimales enseña, no cuántos son ciertos.

### Comprueba

```widget
exercise
pregunta: Una cota es 40 ±0,05 mm. Según la regla 10:1, ¿qué resolución máxima (en mm) debe tener el instrumento?
respuesta: 0.01
tolerancia: 0
unidad: mm
pista: Tolerancia total = 0,10 mm; divide entre 10.
solucion: 0,10 / 10 = 0,01 mm: sirve un calibre de 0,01 mm o un micrómetro.
```

```widget
exercise
pregunta: Mides un eje de acero de 200 mm a 28 °C. ¿Cuántos µm más largo es que a 20 °C? (α = 11,5 µm/m·K)
respuesta: 18.4
tolerancia: 3
unidad: µm
pista: ΔL = α · L · ΔT, con L en metros.
solucion: 11,5 · 0,2 · 8 = 18,4 µm.
```
