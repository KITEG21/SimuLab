import { ArrowLeft, Award, BookOpen, CheckCircle2, Clock3, GraduationCap, Lock, Trophy } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { usePath } from '../api/queries'
import { OeeGauge } from '../components/OeeGauge'
import { EmptyState, ErrorState, LoadingState, PageHeader, ProgressBar, StatusPill } from '../components/ui'
import { formatNumber, levelLabels } from '../lib/format'

export function PathPage() {
  const { pathSlug = '' } = useParams()
  const pathQuery = usePath(pathSlug)

  if (pathQuery.isLoading) {
    return <LoadingState label="Loading path…" />
  }

  if (pathQuery.isError || !pathQuery.data) {
    return (
      <ErrorState
        title="Path not found"
        message={pathQuery.error instanceof Error ? pathQuery.error.message : undefined}
        onRetry={() => void pathQuery.refetch()}
      />
    )
  }

  const path = pathQuery.data

  return (
    <div className="space-y-6">
      <Link to="/academy" className="inline-flex items-center gap-2 text-xs font-medium text-mist-500 hover:text-mist-100">
        <ArrowLeft className="size-3.5" />
        All paths
      </Link>

      <PageHeader eyebrow="Learning path" title={path.title} description={path.description} />

      <section className="panel flex flex-col items-start gap-6 p-6 sm:flex-row sm:items-center">
        <OeeGauge value={path.progressPercent} size={132} label="Path" sublabel={`${formatNumber(path.completedLessons)}/${formatNumber(path.lessonCount)}`} />
        <div className="grid grid-cols-1 min-w-0 flex-1 gap-4 sm:grid-cols-3">
          <div>
            <p className="eyebrow">Lessons</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-mist-50">
              {formatNumber(path.completedLessons)}
              <span className="text-sm text-mist-500"> / {formatNumber(path.lessonCount)}</span>
            </p>
          </div>
          <div>
            <p className="eyebrow">Courses</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-mist-50">{formatNumber(path.courses.length)}</p>
          </div>
          <div>
            <p className="eyebrow">Assessments</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-mist-50">
              {formatNumber(path.courses.filter((course) => course.assessmentPassed).length)}
            </p>
          </div>
          <div className="sm:col-span-3">
            <ProgressBar value={path.progressPercent} showLabel />
          </div>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-mist-50">Courses in this path</h2>
          <span className="text-xs text-mist-500">{formatNumber(path.courses.length)} courses</span>
        </div>

        {path.courses.length === 0 ? (
          <EmptyState title="This path has no courses yet" />
        ) : (
          <div className="space-y-3">
            {path.courses.map((course, index) => {
              const firstLessonLink = `/courses/${course.slug}`
              return (
                <article key={course.id} className="panel p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] font-mono text-sm font-semibold text-glow-soft">
                      {String(index + 1).padStart(2, '0')}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-mist-50">{course.title}</h3>
                        {course.completed ? (
                          <StatusPill status="Completed" label="Course completed" />
                        ) : (
                          <span className="chip border-white/10 bg-white/[0.03] text-mist-300">
                            {levelLabels[course.level] ?? course.level}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 max-w-2xl text-sm text-mist-500">{course.description}</p>

                      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-mist-500">
                        <span className="inline-flex items-center gap-1.5">
                          <BookOpen className="size-3.5" />
                          {formatNumber(course.completedLessons)}/{formatNumber(course.lessonCount)} lessons
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock3 className="size-3.5" />
                          {formatNumber(course.estimatedMinutes)} min
                        </span>
                        {course.assessmentId ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Trophy className="size-3.5" />
                            {course.assessmentPassed
                              ? `Assessment passed · ${formatNumber(course.bestAssessmentScore ?? 0)}%`
                              : course.bestAssessmentScore != null
                                ? `Best score ${formatNumber(course.bestAssessmentScore)}%`
                                : 'Assessment pending'}
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-3 max-w-xl">
                        <ProgressBar value={course.progressPercent} tone={course.completed ? 'emerald' : 'glow'} />
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col gap-2 sm:items-end">
                      <Link to={firstLessonLink} className="btn-secondary px-3 py-2 text-xs">
                        {course.completed ? 'Review course' : course.lessonCount > 0 ? 'Enter course' : 'View course'}
                        <GraduationCap className="size-3.5" />
                      </Link>
                      {course.assessmentId ? (
                        <Link
                          to={`/assessments/${course.assessmentId}`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:underline"
                        >
                          {course.assessmentPassed ? (
                            <>
                              <CheckCircle2 className="size-3.5" /> Assessment passed
                            </>
                          ) : (
                            <>Go to the assessment</>
                          )}
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {path.finalExam ? (
        <section className="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-400/10 text-amber-300">
            {path.finalExam.locked ? <Lock className="size-5" /> : <Award className="size-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-mist-50">{path.finalExam.title}</h2>
              {path.finalExam.passed ? <StatusPill status="Completed" label="Passed" /> : null}
            </div>
            <p className="mt-1.5 max-w-2xl text-sm text-mist-500">{path.finalExam.description}</p>
            <p className="mt-2 text-xs text-mist-500">
              {formatNumber(path.finalExam.questionsPerAttempt)} questions from a bank of {formatNumber(path.finalExam.questionBankSize)} · passing
              score {formatNumber(path.finalExam.passingScore)}% · {formatNumber(path.finalExam.timeLimitMinutes)} min
              {path.finalExam.bestScore != null ? ` · best score ${formatNumber(path.finalExam.bestScore)}%` : ''}
            </p>
            {path.finalExam.locked ? (
              <p className="mt-2 text-xs text-amber-200">To unlock it, pass: {path.finalExam.pendingCourses.join(', ')}.</p>
            ) : null}
          </div>
          {path.finalExam.locked ? null : (
            <Link to={`/assessments/${path.finalExam.id}`} className="btn-secondary shrink-0 px-3 py-2 text-xs">
              {path.finalExam.passed ? 'Retake exam' : 'Take the exam'}
              <Trophy className="size-3.5" />
            </Link>
          )}
        </section>
      ) : null}
    </div>
  )
}
