# Contenido de la academia

Todo lo que se enseña en la plataforma vive en esta carpeta: lecciones, bancos de preguntas y retos. Para cambiarlo no hace falta tocar el código. Basta con editar estos ficheros y reiniciar la API (`docker compose restart api`). Al arrancar, la API sincroniza el contenido con la base de datos sin borrar el progreso de los alumnos.

## Estructura

```text
content/
  challenges.json                      Retos de planta
  paths/
    01-cnc-fundamentals/               Una carpeta por ruta (el número fija el orden en el disco)
      path.json                        slug, título, descripción, icono, color y orden
      exam.json                        Examen final de la ruta (opcional)
      01-introduccion-al-cnc/          Una carpeta por curso
        course.json                    slug, título, descripción, orden, minutos y nivel
        01-que-es-el-cnc.md            Una lección por fichero
        assessment.json                Banco de preguntas del curso
```

El `slug` identifica cada ruta, curso, lección y reto. **No lo cambies** en contenido ya publicado: el progreso de los alumnos está ligado a él. Si cambias un slug, la plataforma lo tratará como contenido nuevo.

## Lecciones

Cada lección es Markdown con una cabecera:

```markdown
---
slug: parametros-de-corte
title: Parámetros de corte
summary: Velocidad de corte, avance y profundidad.
order: 2
minutes: 16
---

## Texto de la lección en Markdown…
```

### Widgets

Los widgets se insertan con un bloque de código de lenguaje `widget`. La primera línea indica el tipo de widget.

**Ejercicio numérico.** La respuesta y la solución nunca llegan al navegador: la API corrige. La lección no se puede completar sin resolver todos sus ejercicios.

````markdown
```widget
exercise
pregunta: Calcula las rpm para una fresa de Ø12 mm con Vc = 150 m/min.
respuesta: 3979
tolerancia: 1
unidad: rpm
pista: n = 1000 · Vc / (π · D).
solucion: n = 1000 · 150 / (π · 12) ≈ 3979 rpm.
```
````

`tolerancia` es el margen admitido en %, y `0` exige el valor exacto. Se aceptan la coma decimal y el signo −.

**Visor de G-code.** `@torno` activa el modo torno (X en diámetro). Con `@objetivo` se convierte en un ejercicio que corrige el servidor:

- `@objetivo sin-avisos`: hay que corregir el programa hasta que no queden avisos **sin cambiar lo que mecaniza**.
- `@objetivo trayectoria`: hay que escribir el programa que mecaniza un plano. El visor dibuja en verde el corte que hay que reproducir.

Todo objetivo lleva, tras una línea `@solucion`, el programa de referencia. El servidor lo quita antes de enviar la lección (al navegador solo llega el plano, como líneas `@plano`), ejecuta el programa del alumno con el mismo intérprete que el visor y lo da por bueno si no tiene avisos y corta lo mismo que la referencia, con una tolerancia de 0,05 mm. No importa cómo esté escrito (absoluto o incremental, I/J o R, en un sentido u otro). Solo cuenta el corte dentro del material (Z ≤ 0 en fresadora, por delante de la cara Z0 en torno), así que las aproximaciones son libres, pero **el punto de entrada sí cuenta**: indícalo en el enunciado. La solución se muestra al acertar o tras tres intentos.

````markdown
```widget
gcode-viewer
@objetivo trayectoria
G21 G90 G17
G00 X0 Y0 Z5.
@solucion
G21 G90 G17
G00 X0 Y0 Z5.
G01 Z-1. F150.
G01 X50. F400.
G01 Y30.
G01 X0
G01 Y0
G00 Z5.
```
````

Las pruebas exigen que la solución no tenga avisos y que el programa inicial no cumpla ya el objetivo.

**Diagrama.** Esquemas SVG integrados, con los colores de la plataforma. El catálogo está en `frontend/src/components/lesson-widgets/diagramCatalog.ts`: `ejes-fresadora`, `ejes-torno`, `cero-maquina-pieza`, `compensacion-radio`, `concordancia-oposicion`, `ciclo-g81`, `ciclo-g71`, `tolerancias-ajustes`, `scan-plc`, `isa95`, `mqtt-pubsub`, `oee-tiempos`, `ladder-marcha-paro` y `cinco-ejes`.

````markdown
```widget
diagram
ejes-fresadora
```
````

**Otros widgets:** `cutting-calculator` (calculadora de corte) y `simulator` seguido del slug de un simulador (`dms-platform`, `plc-ladder`, `population-dynamics`, `genetics`, `predator-prey`, `enzyme-kinetics`). Las pruebas del frontend comprueban que cada diagrama y simulador citado existe.

## Bancos de preguntas (`assessment.json` y `exam.json`)

Cada intento sortea 5 preguntas del banco; el servidor baraja las opciones. Los tests exigen al menos 15 preguntas por banco y que la opción correcta no destaque por su longitud.

```json
{
  "title": "Evaluación: …",
  "description": "…",
  "passingScore": 70,
  "timeLimitMinutes": 10,
  "questions": [
    { "prompt": "¿…?", "options": ["Correcta", "Distractor", "Distractor", "Distractor"], "correct": 0, "explanation": "…" },
    { "generator": "rpm", "description": "Pregunta paramétrica: números nuevos en cada intento" }
  ]
}
```

Los generadores disponibles están en `backend/src/CncAcademy.Infrastructure/Services/QuestionGenerators.cs` (`rpm`, `table-feed`, `availability`, `cp`, `mm-velocity`…).

## Comprobar los cambios

```bash
dotnet test backend/CncAcademy.slnx --filter ContentRulesTests
```

Si un fichero está mal formado, la API no arranca y el error indica el fichero y el problema.

### Examen final de la ruta (`exam.json`)

Tiene el mismo formato que `assessment.json` más `questionsPerAttempt` (preguntas por intento). Se desbloquea cuando el alumno aprueba la evaluación de cada curso de la ruta. Las pruebas exigen al menos 10 preguntas por intento, un banco del doble de tamaño y una nota mínima de 70. Hoy lo tienen *Fundamentos CNC* y *Programación CNC*, las rutas con varios cursos: en una ruta de un solo curso, la evaluación del curso ya cumple esa función.

