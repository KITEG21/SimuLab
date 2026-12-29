import { clsx } from 'clsx'
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock3,
  Factory,
  Gauge,
  GraduationCap,
  Radio,
  Sparkles,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useProgress } from '../api/queries'
import { isGuest, useAuth } from '../auth/auth-context'
import type { Progress } from '../api/types'
import { EmptyState, ErrorState, LoadingState, MetricCard, PageHeader, ProgressBar, StatusPill } from '../components/ui'
import {
  difficultyLabels,
  formatDateTime,
  formatDuration,
  formatNumber,
  relativeTime,
} from '../lib/format'

const badgeIcons: Record<string, ReactNode> = {
  book: <BookOpen className="size-4" />,
  gauge: <Gauge className="size-4" />,
  trophy: <Trophy className="size-4" />,
  radio: <Radio className="size-4" />,
  sparkles: <Sparkles className="size-4" />,
  zap: <Zap className="size-4" />,
  award: <Award className="size-4" />,
}

const XP_PER_LEVEL = 500

export function ProgressPage() {
  const progressQuery = useProgress()

  if (progressQuery.isLoading) {
    return <LoadingState label="Calculating your progress…" />
  }

  if (progressQuery.isError || !progressQuery.data) {
    return (
      <ErrorState
        message={progressQuery.error instanceof Error ? progressQuery.error.message : undefined}
        onRetry={() => void progressQuery.refetch()}
      />
    )
  }

  return (
    <div className="space-y-6">
      <ProgressView progress={progressQuery.data} />
      <DeleteAccount />
    </div>
  )
}

function DeleteAccount() {
  const { user, deleteAccount } = useAuth()
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const guest = isGuest(user?.email)

  async function handleDelete() {
    const question = guest
      ? 'Delete this demo account now? Its progress and batches will be removed.'
      : 'Delete your account? Your progress, batches and attempts will be permanently removed.'
    if (!window.confirm(question)) return
    setDeleting(true)
    setError(null)
    try {
      await deleteAccount()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the account.')
      setDeleting(false)
    }
  }

  return (
    <section className="panel flex flex-wrap items-center justify-between gap-4 border-rose-400/15 p-5">
      <div>
        <h2 className="text-sm font-semibold text-mist-100">Delete account</h2>
        <p className="mt-1 max-w-xl text-xs text-mist-500">
          Permanently removes your account with its progress, batches and challenge attempts.
        </p>
        {error ? <p className="mt-2 text-xs text-rose-300">{error}</p> : null}
      </div>
      <button type="button" className="btn-danger" onClick={() => void handleDelete()} disabled={deleting}>
        {deleting ? 'Deleting…' : 'Delete account'}
      </button>
    </section>
  )
}

/** Progress overview; reused by the instructor's view of a learner. */
export function ProgressView({
  progress,
  eyebrow = 'Your profile',
  title = 'Progress',
  description = 'Academy, simulations and challenges in a single view. Everything you do on the platform earns experience.',
}: {
  progress: Progress
  eyebrow?: string
  title?: string
  description?: string
}) {
  const { academy } = progress
  const level = Math.floor(progress.xp / XP_PER_LEVEL) + 1
  const levelProgress = ((progress.xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100
  const earnedBadges = progress.badges.filter((badge) => badge.earned).length

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        actions={
          <span className="chip border-amber-400/25 bg-amber-400/10 text-amber-200">
            <Zap className="size-3.5" />
            Level {level} · {formatNumber(progress.xp)} XP
          </span>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Lessons"
          value={`${academy.completedLessons}/${academy.totalLessons}`}
          hint={`${academy.completedCourses}/${academy.totalCourses} courses completed`}
          icon={<GraduationCap className="size-4" />}
        />
        <MetricCard
          label="Assessments"
          value={`${academy.assessmentsPassed}/${academy.assessmentAttempts}`}
          hint="passed / attempts"
          icon={<Trophy className="size-4" />}
          tone="amber"
        />
        <MetricCard
          label="Best OEE"
          value={`${progress.bestOeePct.toFixed(1)}%`}
          hint={`average ${progress.averageOeePct.toFixed(1)}%`}
          icon={<Gauge className="size-4" />}
          tone="emerald"
        />
        <MetricCard
          label="Challenges"
          value={`${progress.challengesPassed}/${progress.challengesTotal}`}
          hint={`${formatNumber(progress.challengeAttempts)} attempts`}
          icon={<Award className="size-4" />}
          tone="violet"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <section className="panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Level {level}</p>
                <h2 className="mt-1 text-lg font-semibold text-mist-50">
                  {progress.displayName}
                  <span className="ml-2 text-xs font-normal text-mist-500">{progress.email}</span>
                </h2>
              </div>
              <span className="font-mono text-xs text-mist-500">
                {formatNumber(progress.xp % XP_PER_LEVEL)} / {formatNumber(XP_PER_LEVEL)} XP
              </span>
            </div>
            <ProgressBar value={levelProgress} tone="amber" className="mt-3" showLabel />
            <div className="mt-4 grid gap-3 border-t border-white/[0.05] pt-3 sm:grid-cols-3 grid-cols-1">
              <SmallStat label="Simulations" value={formatNumber(progress.simulationsTotal)} />
              <SmallStat label="Completed" value={formatNumber(progress.simulationsCompleted)} />
              <SmallStat label="Best quality" value={`${progress.bestQualityPct.toFixed(1)}%`} />
            </div>
          </section>

          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-4">
              <div>
                <p className="eyebrow">Academy</p>
                <h2 className="mt-1 text-lg font-semibold text-mist-50">Courses</h2>
              </div>
              <Link to="/academy" className="text-xs font-semibold text-glow-soft hover:underline">
                Explore paths
              </Link>
            </div>

            {academy.courses.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No courses yet"
                  description="Explore the learning paths to get started."
                  icon={<BookOpen className="size-5" />}
                />
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.05]">
                {academy.courses.map((course) => {
                  const percent = course.lessonCount > 0 ? (course.completedLessons / course.lessonCount) * 100 : 0
                  return (
                    <li key={course.courseId} className="px-5 py-4">
                      <div className="flex items-center justify-between gap-3">
                        <Link
                          to={`/courses/${course.slug}`}
                          className="text-sm font-medium text-mist-100 hover:text-glow-soft"
                        >
                          {course.title}
                        </Link>
                        {course.completed ? (
                          <span className="chip border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
                            <CheckCircle2 className="size-3" /> Completed
                          </span>
                        ) : (
                          <span className="font-mono text-xs text-mist-500">
                            {course.completedLessons}/{course.lessonCount}
                          </span>
                        )}
                      </div>
                      <ProgressBar value={percent} tone={course.completed ? 'emerald' : 'glow'} className="mt-2.5" />
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-4">
              <div>
                <p className="eyebrow">Plant</p>
                <h2 className="mt-1 text-lg font-semibold text-mist-50">Recent sessions</h2>
              </div>
              <Link to="/simulations" className="text-xs font-semibold text-glow-soft hover:underline">
                See all
              </Link>
            </div>

            {progress.recentSessions.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No simulations"
                  description="Launch a batch to start measuring your OEE."
                  icon={<Factory className="size-5" />}
                  action={
                    <Link to="/machines" className="btn-primary">
                      Go to the machines
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-xs uppercase tracking-[0.16em] text-mist-500">
                      <th className="px-5 py-3 font-medium">Machine</th>
                      <th className="px-5 py-3 font-medium">State</th>
                      <th className="px-5 py-3 font-medium">Production</th>
                      <th className="px-5 py-3 font-medium">Started</th>
                      <th className="px-5 py-3 text-right font-medium">Progress</th>
                    </tr>
                  </thead>
                  <tbody>
                    {progress.recentSessions.slice(0, 8).map((session) => (
                      <tr key={session.id} className="table-row">
                        <td className="px-5 py-3">
                          <Link
                            to={`/machines/${session.machineId}`}
                            className="font-medium text-mist-100 hover:text-glow-soft"
                          >
                            {session.machineName}
                          </Link>
                          <p className="font-mono text-xs uppercase tracking-widest text-mist-500">
                            {session.machineCode}
                          </p>
                        </td>
                        <td className="px-5 py-3">
                          <StatusPill status={session.status} />
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-mist-300">
                          {formatNumber(session.totalCount)} / {formatNumber(session.targetCount)}
                        </td>
                        <td className="px-5 py-3 text-xs text-mist-500">{relativeTime(session.startedAt)}</td>
                        <td className="px-5 py-3 text-right font-mono text-xs text-mist-300">
                          {session.progressPercent.toFixed(0)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="panel overflow-hidden">
            <div className="border-b border-white/[0.05] px-5 py-4">
              <p className="eyebrow">Assessments</p>
              <h2 className="mt-1 text-lg font-semibold text-mist-50">Recent attempts</h2>
            </div>

            {progress.recentAssessmentAttempts.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-mist-500">You have not taken any assessments yet.</p>
            ) : (
              <ul className="divide-y divide-white/[0.05]">
                {progress.recentAssessmentAttempts.slice(0, 8).map((attempt) => (
                  <li key={attempt.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                    <span
                      className={clsx(
                        'flex size-8 items-center justify-center rounded-lg border',
                        attempt.passed
                          ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
                          : 'border-rose-400/25 bg-rose-400/10 text-rose-300',
                      )}
                    >
                      {attempt.passed ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-mist-100">{attempt.assessmentTitle}</p>
                      <p className="text-xs text-mist-500">{formatDateTime(attempt.completedAt)}</p>
                    </div>
                    <span className="font-mono text-sm text-mist-100">{attempt.score.toFixed(0)}%</span>
                    <span
                      className={clsx(
                        'chip',
                        attempt.passed
                          ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
                          : 'border-white/10 bg-white/[0.04] text-mist-500',
                      )}
                    >
                      {attempt.passed ? 'Passed' : 'Not passed'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="size-4 text-amber-300" />
                <h2 className="text-sm font-semibold text-mist-100">Badges</h2>
              </div>
              <span className="font-mono text-xs text-mist-500">
                {earnedBadges}/{progress.badges.length}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              {progress.badges.map((badge) => (
                <div
                  key={badge.code}
                  className={clsx(
                    'rounded-xl border p-3 text-center transition',
                    badge.earned
                      ? 'border-amber-400/25 bg-amber-400/[0.06]'
                      : 'border-white/[0.06] bg-white/[0.015] opacity-60',
                  )}
                  title={badge.description}
                >
                  <span
                    className={clsx(
                      'mx-auto flex size-9 items-center justify-center rounded-lg',
                      badge.earned ? 'bg-amber-400/10 text-amber-300' : 'bg-white/[0.04] text-mist-500',
                    )}
                  >
                    {badgeIcons[badge.icon] ?? <Award className="size-4" />}
                  </span>
                  <p className={clsx('mt-2 text-xs font-semibold', badge.earned ? 'text-mist-100' : 'text-mist-500')}>
                    {badge.title}
                  </p>
                  <p className="mt-0.5 text-xs leading-4 text-mist-500">{badge.description}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="panel p-5">
            <div className="flex items-center gap-2">
              <Trophy className="size-4 text-glow-soft" />
              <h2 className="text-sm font-semibold text-mist-100">Challenges</h2>
            </div>
            <ul className="mt-2 divide-y divide-white/[0.05]">
              {progress.challenges.map((challenge) => (
                <li key={challenge.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <Link
                      to="/challenges"
                      className="block truncate text-xs font-medium text-mist-100 hover:text-glow-soft"
                    >
                      {challenge.title}
                    </Link>
                    <p className="text-xs text-mist-500">
                      {difficultyLabels[challenge.difficulty] ?? challenge.difficulty} · {challenge.xpReward} XP
                    </p>
                  </div>
                  {challenge.passed ? (
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-300" />
                  ) : (
                    <span className="shrink-0 font-mono text-xs text-mist-500">{challenge.attempts} att.</span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="panel p-5">
            <div className="flex items-center gap-2">
              <Clock3 className="size-4 text-glow-soft" />
              <h2 className="text-sm font-semibold text-mist-100">Learning time</h2>
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-mist-50">
              {formatDuration(academy.learningSeconds)}
            </p>
            <p className="mt-1 text-xs text-mist-500">
              {academy.completedLessons} of {academy.totalLessons} lessons completed.
            </p>
            {academy.totalLessons > 0 ? (
              <ProgressBar
                value={(academy.completedLessons / academy.totalLessons) * 100}
                className="mt-3"
                showLabel
              />
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  )
}

function SmallStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
      <p className="text-xs uppercase tracking-wider text-mist-500">{label}</p>
      <p className="mt-0.5 font-mono text-lg font-semibold text-mist-100">{value}</p>
    </div>
  )
}
