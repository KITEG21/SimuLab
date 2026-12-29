---
slug: statistical-process-control
title: Primera pieza y control estadístico
summary: Cp, Cpk y cómo detectar que el proceso se desvía.
order: 3
minutes: 13
---

## Del primer artículo a la serie

### Inspección de primer artículo

Antes de liberar la serie se mide **completamente** la primera pieza frente al plano. Si algo está fuera, se corrige (corrector de herramienta, offset, programa) y se vuelve a medir. Solo entonces se produce.

### Variación y capacidad

Ningún proceso es perfectamente repetible: las medidas se reparten alrededor de una media μ con una desviación típica σ. Dos índices comparan esa variación con la tolerancia:

```text
Cp  = (LSE − LIE) / (6σ)
Cpk = mín(LSE − μ, μ − LIE) / (3σ)
```

- **Cp** mide si el proceso *cabe* en la tolerancia.
- **Cpk** mide si además está *centrado*. Cp alto con Cpk bajo significa un proceso estrecho pero desplazado hacia un límite.
- Un valor habitual de aceptación en automoción es **Cpk ≥ 1,33**.

### Ejemplo resuelto

Cota 30 ±0,03 mm. El proceso tiene media 30,012 mm y σ = 0,004 mm.

```text
Cp  = 0,06 / (6 · 0,004)              = 2,50
Cpk = mín(30,03 − 30,012, 30,012 − 29,97) / (3 · 0,004)
    = mín(0,018, 0,042) / 0,012        = 1,50
```

El proceso es muy estrecho (Cp 2,5), pero está desplazado hacia el límite superior. Corrigiendo el desgaste en −0,012 mm la media vuelve al nominal y Cpk sube a 2,5.

```widget
exercise
question: Cota 20 ±0,02 mm, σ = 0,005 mm, media 20,010 mm. ¿Cuánto vale Cpk?
answer: 0.67
tolerance: 2
unit: 
hint: Cpk = mín(LSE − μ, μ − LIE) / 3σ.
solution: mín(0,010, 0,030) / 0,015 ≈ 0,67: el proceso fabricará piezas fuera de tolerancia.
```

### Deriva por desgaste de herramienta

El desgaste no aumenta la dispersión de golpe: **desplaza la media**. En un torneado exterior el diámetro crece poco a poco a medida que el filo se gasta, hasta salirse de tolerancia. Las respuestas típicas son:

1. Corregir el **corrector de desgaste** de la herramienta en el control.
2. Cambiar la herramienta antes del final de su vida (por número de piezas o por vigilancia de carga y vibración).

### En la planta virtual

El perfil **deriva de calidad** reproduce este efecto: el scrap crece con el desgaste. La vibración del husillo es tu indicador adelantado; cambiar la herramienta a tiempo cuesta unos segundos de disponibilidad y ahorra muchas piezas malas.
