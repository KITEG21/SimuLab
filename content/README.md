# Academy content

Everything taught on the platform lives in this folder: lessons, question banks and challenges. Changing it does not require touching the code. Edit these files and restart the API (`docker compose restart api`). On start-up, the API syncs the content with the database without deleting the students' progress.

## Structure

```text
content/
  challenges.json                      Plant challenges
  paths/
    01-cnc-fundamentals/               One folder per path (the number sets the order on disk)
      path.json                        slug, title, description, icon, colour and order
      exam.json                        Final exam of the path (optional)
      01-introduction-to-cnc/          One folder per course
        course.json                    slug, title, description, order, minutes and level
        01-what-is-cnc.md              One lesson per file
        assessment.json                The course's question bank
```

The `slug` identifies each path, course, lesson and challenge. **Do not change it** on published content: students' progress is tied to it. If you change a slug, the platform will treat it as new content.

`level` takes `Beginner`, `Intermediate` or `Advanced`.

## Lessons

Each lesson is Markdown with front matter:

```markdown
---
slug: cutting-parameters
title: Cutting parameters
summary: Cutting speed, feed and depth.
order: 2
minutes: 16
---

## Lesson text in Markdown…
```

### Widgets

Widgets are inserted with a code block whose language is `widget`. The first line gives the widget type.

**Numeric exercise.** The answer and the solution never reach the browser: the API grades it. The lesson cannot be completed until all its exercises are solved.

````markdown
```widget
exercise
question: Calculate the rpm for a Ø12 mm end mill with Vc = 150 m/min.
answer: 3979
tolerance: 1
unit: rpm
hint: n = 1000 · Vc / (π · D).
solution: n = 1000 · 150 / (π · 12) ≈ 3979 rpm.
```
````

`tolerance` is the accepted margin in %, and `0` requires the exact value. Thousands separators (`1,146`), a decimal comma (`3,6`) and the − sign are accepted in answers.

**G-code viewer.** `@lathe` switches on lathe mode (X in diameter). With `@objective` it becomes an exercise graded by the server:

- `@objective no-warnings`: the program has to be fixed until no warnings are left **without changing what it machines**.
- `@objective toolpath`: the learner has to write the program that machines a drawing. The viewer draws the cut to reproduce in green.

Every objective carries the reference program after an `@solution` line. The server removes it before sending the lesson (only the drawing reaches the browser, as `@plan` lines), runs the learner's program with the same interpreter as the viewer and accepts it if it has no warnings and cuts the same as the reference, with a tolerance of 0.05 mm. How it is written does not matter (absolute or incremental, I/J or R, one direction or the other). Only the cut inside the material counts (Z ≤ 0 on the mill, beyond the Z0 face on the lathe), so approaches are free, but **the entry point does count**: state it in the exercise text. The solution is shown on success or after three attempts.

````markdown
```widget
gcode-viewer
@objective toolpath
G21 G90 G17
G00 X0 Y0 Z5.
@solution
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

The tests require the solution to have no warnings and the starting program not to meet the objective already.

**Diagram.** Built-in SVG schematics in the platform colours. The catalogue is in `frontend/src/components/lesson-widgets/diagramCatalog.ts`: `mill-axes`, `lathe-axes`, `machine-work-zero`, `cutter-compensation`, `climb-conventional`, `g81-cycle`, `g71-cycle`, `tolerances-fits`, `plc-scan`, `isa95`, `mqtt-pubsub`, `oee-times`, `ladder-start-stop` and `five-axis`.

````markdown
```widget
diagram
mill-axes
```
````

**Other widgets:** `cutting-calculator` (cutting calculator) and `simulator` followed by a simulator slug (`dms-platform`, `plc-ladder`, `population-dynamics`, `genetics`, `predator-prey`, `enzyme-kinetics`). The frontend tests check that every referenced diagram and simulator exists.

## Question banks (`assessment.json` and `exam.json`)

Each attempt draws 5 questions from the bank; the server shuffles the options. The tests require at least 15 questions per bank and that the correct option does not stand out by its length.

```json
{
  "title": "Assessment: …",
  "description": "…",
  "passingScore": 70,
  "timeLimitMinutes": 10,
  "questions": [
    { "prompt": "…?", "options": ["Correct", "Distractor", "Distractor", "Distractor"], "correct": 0, "explanation": "…" },
    { "generator": "rpm", "description": "Parametric question: new numbers on every attempt" }
  ]
}
```

The available generators are in `backend/src/SimuLab.Infrastructure/Services/QuestionGenerators.cs` (`rpm`, `table-feed`, `availability`, `cp`, `mm-velocity`…).

### Path final exam (`exam.json`)

It has the same format as `assessment.json` plus `questionsPerAttempt` (questions per attempt). It unlocks once the student passes the assessment of every course in the path. The tests require at least 10 questions per attempt, a bank twice that size and a passing score of at least 70. Today *CNC fundamentals* and *CNC programming* have one, the paths with several courses: in a single-course path, the course assessment already plays that role.

## Checking your changes

```bash
dotnet test backend/SimuLab.slnx --filter ContentRulesTests
```

If a file is malformed, the API does not start and the error names the file and the problem.
