import { ArrowLeft, BookOpen, Target, Trophy } from 'lucide-react'
import { Suspense } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { usePath, usePaths } from '../api/queries'
import { EmptyState, LoadingState, PageHeader, ProgressBar } from '../components/ui'
import { findSimulator } from '../simulators/registry'
import { categoryLabels } from '../simulators/types'

export function SimulatorPage() {
  const { slug } = useParams()
  const simulator = findSimulator(slug)
  // Lessons for a simulator live in the learning path that shares its slug. Only ask for it when that path
  // exists: some simulators (the PLC, used inside the automation path) have no path of their own.
  const paths = usePaths()
  const hasPath = Boolean(simulator && !simulator.externalRoute && paths.data?.some((path) => path.slug === simulator.slug))
  const pathQuery = usePath(hasPath && simulator ? simulator.slug : '')
  const learningPath = pathQuery.data

  if (!simulator) {
    return (
      <EmptyState
        title="Simulator not found"
        action={
          <Link to="/simulators" className="btn-secondary">
            Back to the catalogue
          </Link>
        }
      />
    )
  }
  if (simulator.externalRoute) {
    return <Navigate to={simulator.externalRoute} replace />
  }

  const Engine = simulator.component

  return (
    <div className="space-y-6">
      <Link to="/simulators" className="inline-flex items-center gap-1.5 text-sm text-mist-500 hover:text-mist-100">
        <ArrowLeft className="size-4" /> Simulators
      </Link>
      <PageHeader
        eyebrow={categoryLabels[simulator.category]}
        title={simulator.title}
        description={simulator.description}
      />

      {Engine ? (
        <Suspense fallback={<LoadingState label="Loading simulator…" />}>
          <div className="@container"><Engine /></div>
        </Suspense>
      ) : (
        <EmptyState
          title="This simulator is in development"
          description="It is already on the platform roadmap. This is what you will be able to practise:"
        />
      )}

      {learningPath ? (
        <section className="panel space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
              <BookOpen className="size-4 text-glow" /> Learn with this simulator
            </h2>
            <span className="font-mono text-xs text-glow-soft">
              {learningPath.completedLessons}/{learningPath.lessonCount} lessons
            </span>
          </div>
          <ProgressBar value={learningPath.progressPercent} showLabel />
          <ul className="space-y-2">
            {learningPath.courses.map((course) => (
              <li
                key={course.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
              >
                <div>
                  <Link to={`/courses/${course.slug}`} className="text-sm font-medium text-mist-50 hover:text-glow-soft">
                    {course.title}
                  </Link>
                  <p className="text-xs text-mist-500">
                    {course.completedLessons}/{course.lessonCount} lessons · {course.estimatedMinutes} min
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link to={`/courses/${course.slug}`} className="btn-secondary text-xs">
                    {course.completedLessons > 0 ? 'Continue' : 'Start'}
                  </Link>
                  {course.assessmentId ? (
                    <Link to={`/assessments/${course.assessmentId}`} className="btn-ghost text-xs">
                      <Trophy className="size-3.5" />
                      {course.assessmentPassed ? `Passed · ${course.bestAssessmentScore?.toFixed(0)}%` : 'Assessment'}
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="panel p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-mist-100">
            <Target className="size-4 text-glow" /> Learning goals
          </h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-mist-300">
            {simulator.learningGoals.map((goal) => (
              <li key={goal}>{goal}</li>
            ))}
          </ul>
        </div>
        {simulator.modules ? (
          <div className="panel p-5">
            <h2 className="mb-3 text-sm font-semibold text-mist-100">Modules</h2>
            <dl className="space-y-3 text-sm">
              {simulator.modules.map((module) => (
                <div key={module.name}>
                  <dt className="font-mono text-glow-soft">{module.name}</dt>
                  <dd className="text-mist-300">{module.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </section>
    </div>
  )
}
