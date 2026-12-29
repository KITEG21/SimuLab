import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Circle, Clock3, PlayCircle, Trophy } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useCourse } from '../api/queries'
import { EmptyState, ErrorState, LoadingState, PageHeader, ProgressBar, StatusPill } from '../components/ui'
import { formatNumber, levelLabels } from '../lib/format'

const statusLabel: Record<string, string> = {
  NotStarted: 'Sin empezar',
  InProgress: 'En curso',
  Completed: 'Completada',
}

export function CoursePage() {
  const { courseSlug = '' } = useParams()
  const courseQuery = useCourse(courseSlug)

  if (courseQuery.isLoading) {
    return <LoadingState label="Cargando curso…" />
  }

  if (courseQuery.isError || !courseQuery.data) {
    return (
      <ErrorState
        title="Curso no encontrado"
        message={courseQuery.error instanceof Error ? courseQuery.error.message : undefined}
        onRetry={() => void courseQuery.refetch()}
      />
    )
  }

  const { course, lessons } = courseQuery.data
  const nextLesson = lessons.find((lesson) => lesson.status !== 'Completed') ?? lessons[0]

  return (
    <div className="space-y-6">
      <Link to="/academy" className="inline-flex items-center gap-2 text-xs font-medium text-mist-500 hover:text-mist-100">
        <ArrowLeft className="size-3.5" />
        Academia
      </Link>

      <PageHeader
        eyebrow={`Curso · ${levelLabels[course.level] ?? course.level}`}
        title={course.title}
        description={course.description}
        actions={
          nextLesson ? (
            <Link to={`/lessons/${nextLesson.id}`} className="btn-primary">
              <PlayCircle className="size-4" />
              {course.completed ? 'Repasar curso' : course.completedLessons > 0 ? 'Continuar curso' : 'Empezar curso'}
            </Link>
          ) : null
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <section className="panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.05] px-5 py-4">
            <div className="flex items-center gap-2">
              <BookOpen className="size-4 text-glow-soft" />
              <h2 className="text-sm font-semibold text-mist-100">Lecciones</h2>
            </div>
            <span className="text-xs text-mist-500">
              {formatNumber(course.completedLessons)}/{formatNumber(course.lessonCount)} completadas
            </span>
          </div>

          {lessons.length === 0 ? (
            <div className="p-5">
              <EmptyState title="Este curso no tiene lecciones todavía" />
            </div>
          ) : (
            <ol className="divide-y divide-white/[0.05]">
              {lessons.map((lesson, index) => {
                const completed = lesson.status === 'Completed'
                return (
                  <li key={lesson.id}>
                    <Link
                      to={`/lessons/${lesson.id}`}
                      className="flex items-start gap-4 px-5 py-4 transition hover:bg-white/[0.02]"
                    >
                      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center">
                        {completed ? (
                          <CheckCircle2 className="size-5 text-emerald-300" />
                        ) : (
                          <Circle className="size-5 text-mist-700" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs uppercase tracking-widest text-mist-500">
                            Lección {String(index + 1).padStart(2, '0')}
                          </span>
                          <StatusPill
                            status={lesson.status === 'Completed' ? 'Completed' : 'Pending'}
                            label={statusLabel[lesson.status] ?? lesson.status}
                            className="px-2 py-0 text-xs"
                          />
                        </div>
                        <p className="mt-1 text-sm font-semibold text-mist-100">{lesson.title}</p>
                        <p className="mt-1 line-clamp-2 text-xs text-mist-500">{lesson.summary}</p>
                        <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-mist-500">
                          <Clock3 className="size-3" />
                          {formatNumber(lesson.estimatedMinutes)} min
                        </p>
                      </div>
                      <ArrowRight className="mt-1 size-4 shrink-0 text-mist-700" />
                    </Link>
                  </li>
                )
              })}
            </ol>
          )}
        </section>

        <aside className="space-y-4">
          <section className="panel p-5">
            <p className="eyebrow">Tu progreso</p>
            <p className="mt-2 font-mono text-3xl font-semibold text-mist-50">
              {course.progressPercent.toFixed(0)}%
            </p>
            <ProgressBar value={course.progressPercent} tone={course.completed ? 'emerald' : 'glow'} className="mt-3" />
            <div className="mt-4 space-y-2 border-t border-white/[0.05] pt-3 text-xs">
              <div className="flex justify-between">
                <span className="text-mist-500">Lecciones</span>
                <span className="font-mono text-mist-100">
                  {formatNumber(course.completedLessons)}/{formatNumber(course.lessonCount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-mist-500">Duración</span>
                <span className="font-mono text-mist-100">{formatNumber(course.estimatedMinutes)} min</span>
              </div>
              <div className="flex justify-between">
                <span className="text-mist-500">Nivel</span>
                <span className="font-mono text-mist-100">{levelLabels[course.level] ?? course.level}</span>
              </div>
            </div>
          </section>

          {course.assessmentId ? (
            <section className="panel p-5">
              <div className="flex items-center gap-2">
                <Trophy className="size-4 text-amber-300" />
                <p className="text-sm font-semibold text-mist-100">Evaluación del curso</p>
              </div>
              <p className="mt-2 text-xs text-mist-500">
                {course.assessmentPassed
                  ? `Superada con una nota de ${formatNumber(course.bestAssessmentScore ?? 0)}%. Puedes repetirla para mejorar.`
                  : course.bestAssessmentScore != null
                    ? `Mejor intento: ${formatNumber(course.bestAssessmentScore)}%. Necesitas alcanzar el mínimo para superarla.`
                    : 'Pon a prueba lo aprendido con preguntas de mecanizado y proceso.'}
              </p>
              <Link to={`/assessments/${course.assessmentId}`} className="btn-secondary mt-4 w-full">
                {course.assessmentPassed ? 'Repetir evaluación' : 'Abrir evaluación'}
              </Link>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  )
}
