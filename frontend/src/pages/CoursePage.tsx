import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Circle, Clock3, PlayCircle, Trophy } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useCourse } from '../api/queries'
import { EmptyState, ErrorState, LoadingState, PageHeader, ProgressBar, StatusPill } from '../components/ui'
import { formatNumber, levelLabels } from '../lib/format'

const statusLabel: Record<string, string> = {
  NotStarted: 'Not started',
  InProgress: 'In progress',
  Completed: 'Completed',
}

export function CoursePage() {
  const { courseSlug = '' } = useParams()
  const courseQuery = useCourse(courseSlug)

  if (courseQuery.isLoading) {
    return <LoadingState label="Loading course…" />
  }

  if (courseQuery.isError || !courseQuery.data) {
    return (
      <ErrorState
        title="Course not found"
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
        Academy
      </Link>

      <PageHeader
        eyebrow={`Course · ${levelLabels[course.level] ?? course.level}`}
        title={course.title}
        description={course.description}
        actions={
          nextLesson ? (
            <Link to={`/lessons/${nextLesson.id}`} className="btn-primary">
              <PlayCircle className="size-4" />
              {course.completed ? 'Review course' : course.completedLessons > 0 ? 'Continue course' : 'Start course'}
            </Link>
          ) : null
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        <section className="panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.05] px-5 py-4">
            <div className="flex items-center gap-2">
              <BookOpen className="size-4 text-glow-soft" />
              <h2 className="text-sm font-semibold text-mist-100">Lessons</h2>
            </div>
            <span className="text-xs text-mist-500">
              {formatNumber(course.completedLessons)}/{formatNumber(course.lessonCount)} completed
            </span>
          </div>

          {lessons.length === 0 ? (
            <div className="p-5">
              <EmptyState title="This course has no lessons yet" />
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
                            Lesson {String(index + 1).padStart(2, '0')}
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
            <p className="eyebrow">Your progress</p>
            <p className="mt-2 font-mono text-3xl font-semibold text-mist-50">
              {course.progressPercent.toFixed(0)}%
            </p>
            <ProgressBar value={course.progressPercent} tone={course.completed ? 'emerald' : 'glow'} className="mt-3" />
            <div className="mt-4 space-y-2 border-t border-white/[0.05] pt-3 text-xs">
              <div className="flex justify-between">
                <span className="text-mist-500">Lessons</span>
                <span className="font-mono text-mist-100">
                  {formatNumber(course.completedLessons)}/{formatNumber(course.lessonCount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-mist-500">Duration</span>
                <span className="font-mono text-mist-100">{formatNumber(course.estimatedMinutes)} min</span>
              </div>
              <div className="flex justify-between">
                <span className="text-mist-500">Level</span>
                <span className="font-mono text-mist-100">{levelLabels[course.level] ?? course.level}</span>
              </div>
            </div>
          </section>

          {course.assessmentId ? (
            <section className="panel p-5">
              <div className="flex items-center gap-2">
                <Trophy className="size-4 text-amber-300" />
                <p className="text-sm font-semibold text-mist-100">Course assessment</p>
              </div>
              <p className="mt-2 text-xs text-mist-500">
                {course.assessmentPassed
                  ? `Passed with a score of ${formatNumber(course.bestAssessmentScore ?? 0)}%. You can retake it to improve.`
                  : course.bestAssessmentScore != null
                    ? `Best attempt: ${formatNumber(course.bestAssessmentScore)}%. You need to reach the passing score.`
                    : 'Test what you have learned with machining and process questions.'}
              </p>
              <Link to={`/assessments/${course.assessmentId}`} className="btn-secondary mt-4 w-full">
                {course.assessmentPassed ? 'Retake assessment' : 'Open assessment'}
              </Link>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  )
}
