import { clsx } from 'clsx'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock3,
  Trophy,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/endpoints'
import { useCompleteLesson, useCourse, useLesson } from '../api/queries'
import { LessonMarkdown } from '../components/lesson-widgets/LessonMarkdown'
import { useToast } from '../components/toast-context'
import { ErrorState, LoadingState, ProgressBar } from '../components/ui'
import { formatNumber } from '../lib/format'

export function LessonPage() {
  const { lessonId = '' } = useParams()
  const lessonQuery = useLesson(lessonId)
  const lesson = lessonQuery.data
  const courseQuery = useCourse(lesson?.courseSlug ?? '')
  const completeLesson = useCompleteLesson(lessonId)
  const toast = useToast()
  const startedAt = useRef<number | null>(null)

  // Solved tasks come from the server; answers checked during this visit are added as they are confirmed.
  const [solvedNow, setSolvedNow] = useState(() => ({ lessonId, ids: new Set<string>() }))
  if (solvedNow.lessonId !== lessonId) setSolvedNow({ lessonId, ids: new Set<string>() })
  const solved = useMemo(
    () => new Set([...(lessonQuery.data?.solvedTasks ?? []), ...solvedNow.ids]),
    [lessonQuery.data?.solvedTasks, solvedNow.ids],
  )
  const handleCheck = useCallback(
    async (taskKey: string, answer: string | null) => {
      const result = await api.checkLessonTask(lessonId, taskKey, answer)
      if (result.correct) {
        setSolvedNow((current) => ({ ...current, ids: new Set(current.ids).add(taskKey) }))
      }
      return result
    },
    [lessonId],
  )
  const taskIds = lessonQuery.data?.taskKeys ?? []
  const pendingTasks = taskIds.filter((id) => !solved.has(id)).length

  useEffect(() => {
    startedAt.current = Date.now()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [lessonId])

  if (lessonQuery.isLoading) {
    return <LoadingState label="Abriendo lección…" />
  }

  if (lessonQuery.isError || !lesson) {
    return (
      <ErrorState
        title="Lección no encontrada"
        message={lessonQuery.error instanceof Error ? lessonQuery.error.message : undefined}
        onRetry={() => void lessonQuery.refetch()}
      />
    )
  }

  const lessons = courseQuery.data?.lessons ?? []
  const currentIndex = lessons.findIndex((item) => item.id === lesson.id)
  const nextLesson = currentIndex >= 0 ? lessons[currentIndex + 1] : undefined
  const course = courseQuery.data?.course
  const completed = lesson.status === 'Completed'

  function handleComplete() {
    const elapsed = Math.max(30, Math.round((Date.now() - (startedAt.current ?? Date.now())) / 1000))
    completeLesson.mutate(elapsed, {
      onSuccess: () => toast.push('Lección completada', { tone: 'success', description: '+10 XP en tu progreso.' }),
      onError: (error) =>
        toast.push('No se pudo completar la lección', {
          tone: 'error',
          description: error instanceof Error ? error.message : undefined,
        }),
    })
  }

  return (
    <div className="space-y-5">
      <nav className="flex flex-wrap items-center gap-2 text-xs text-mist-500">
        <Link to="/academy" className="hover:text-mist-100">
          Academia
        </Link>
        <span>/</span>
        <Link to={`/academy/${lesson.pathSlug}`} className="hover:text-mist-100">
          {lesson.pathTitle}
        </Link>
        <span>/</span>
        <Link to={`/courses/${lesson.courseSlug}`} className="hover:text-mist-100">
          {lesson.courseTitle}
        </Link>
      </nav>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <article className="panel overflow-hidden">
          <header className="border-b border-white/[0.05] px-6 py-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-mist-500">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="size-3.5" />
                {lesson.courseTitle}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="size-3.5" />
                {formatNumber(lesson.estimatedMinutes)} min
              </span>
              {completed ? (
                <span className="chip border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
                  <CheckCircle2 className="size-3" /> Completada
                </span>
              ) : null}
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-mist-50">{lesson.title}</h1>
            <p className="mt-2 max-w-3xl text-sm text-mist-500">{lesson.summary}</p>
          </header>

          <div className="prose-cnc px-6 py-6">
            <LessonMarkdown content={lesson.contentMarkdown} solved={solved} onCheck={handleCheck} />
          </div>

          {taskIds.length > 0 && !completed ? (
            <div className="border-t border-white/[0.05] px-6 pt-4">
              <p className={clsx('text-sm', pendingTasks > 0 ? 'text-amber-200' : 'text-emerald-300')}>
                {pendingTasks > 0
                  ? `Ejercicios resueltos: ${taskIds.length - pendingTasks} de ${taskIds.length}. Resuélvelos todos para completar la lección.`
                  : 'Todos los ejercicios resueltos: ya puedes marcar la lección como completada.'}
              </p>
            </div>
          ) : null}
          <footer className="flex flex-col gap-3 border-t border-white/[0.05] px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <Link to={`/courses/${lesson.courseSlug}`} className="btn-ghost px-0 text-mist-500 hover:bg-transparent">
              <ArrowLeft className="size-4" />
              Volver al curso
            </Link>

            <div className="flex flex-wrap gap-2">
              {nextLesson ? (
                <Link to={`/lessons/${nextLesson.id}`} className="btn-secondary">
                  Siguiente lección
                  <ArrowRight className="size-4" />
                </Link>
              ) : lesson.assessmentId ? (
                <Link to={`/assessments/${lesson.assessmentId}`} className="btn-secondary">
                  <Trophy className="size-4" />
                  Ir a la evaluación
                </Link>
              ) : null}

              <button
                type="button"
                className={clsx(completed ? 'btn-secondary' : 'btn-primary')}
                onClick={handleComplete}
                disabled={completed || completeLesson.isPending || pendingTasks > 0}
              >
                {completeLesson.isPending ? 'Guardando…' : completed ? 'Lección completada' : 'Marcar como completada'}
                {!completed && !completeLesson.isPending ? <CheckCircle2 className="size-4" /> : null}
              </button>
            </div>
          </footer>
        </article>

        <aside className="space-y-4">
          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Curso</p>
              {course ? <span className="font-mono text-xs text-glow-soft">{course.progressPercent.toFixed(0)}%</span> : null}
            </div>
            <Link to={`/courses/${lesson.courseSlug}`} className="mt-2 block text-sm font-semibold text-mist-100 hover:text-glow-soft">
              {lesson.courseTitle}
            </Link>
            {course ? <ProgressBar value={course.progressPercent} className="mt-3" /> : null}

            <ol className="mt-4 space-y-1 border-t border-white/[0.05] pt-3">
              {lessons.length === 0 ? (
                <li className="py-2 text-xs text-mist-500">
                  {courseQuery.isLoading ? 'Cargando lecciones…' : 'Sin lecciones.'}
                </li>
              ) : (
                lessons.map((item, index) => {
                  const isCurrent = item.id === lesson.id
                  const isDone = item.status === 'Completed'
                  return (
                    <li key={item.id}>
                      <Link
                        to={`/lessons/${item.id}`}
                        className={clsx(
                          'flex items-center gap-2 rounded-lg px-2 py-2 text-xs transition',
                          isCurrent
                            ? 'bg-glow/10 text-glow-soft'
                            : 'text-mist-500 hover:bg-white/[0.04] hover:text-mist-300',
                        )}
                      >
                        {isDone ? (
                          <CheckCircle2 className="size-3.5 shrink-0 text-emerald-300" />
                        ) : (
                          <Circle className="size-3.5 shrink-0" />
                        )}
                        <span className="min-w-0 flex-1 truncate">
                          {String(index + 1).padStart(2, '0')}. {item.title}
                        </span>
                      </Link>
                    </li>
                  )
                })
              )}
            </ol>
          </section>

          {lesson.assessmentId ? (
            <section className="panel p-5">
              <div className="flex items-center gap-2">
                <Trophy className="size-4 text-amber-300" />
                <p className="text-sm font-semibold text-mist-100">Evaluación del curso</p>
              </div>
              <p className="mt-2 text-xs text-mist-500">
                Completa la evaluación cuando domines las lecciones. Puedes repetirla tantas veces como quieras.
              </p>
              <Link to={`/assessments/${lesson.assessmentId}`} className="btn-secondary mt-4 w-full">
                Abrir evaluación
              </Link>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  )
}
