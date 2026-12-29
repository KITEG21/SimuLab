import { clsx } from 'clsx'
import {
  ArrowRight,
  Award,
  BookOpen,
  ChevronRight,
  CirclePlay,
  Factory,
  FlaskConical,
  Gauge,
  GraduationCap,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useDashboard, useMachines } from '../api/queries'
import { ProgressBar, StatusPill, ErrorState, LoadingState, MetricCard, PageHeader } from '../components/ui'
import { OeeGauge } from '../components/OeeGauge'
import { simulators } from '../simulators/registry'
import { accentStyles, simulatorHref, simulatorIcons } from '../simulators/visuals'
import { difficultyLabels, faultProfiles, formatNumber, formatPercent, relativeTime } from '../lib/format'

function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 20) return 'Good afternoon'
  return 'Good evening'
}

export function DashboardPage() {
  const dashboardQuery = useDashboard()
  const machinesQuery = useMachines()

  if (dashboardQuery.isLoading) {
    return <LoadingState label="Loading your dashboard…" />
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <ErrorState
        message={dashboardQuery.error instanceof Error ? dashboardQuery.error.message : undefined}
        onRetry={() => void dashboardQuery.refetch()}
      />
    )
  }

  const dashboard = dashboardQuery.data
  const academy = dashboard.academy
  const machines = machinesQuery.data ?? []
  const lessonPct = academy.totalLessons > 0 ? (academy.completedLessons / academy.totalLessons) * 100 : 0

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${greeting()}, ${dashboard.displayName.split(' ')[0]}`}
        title="Your learning hub"
        description="Pick a simulator to practise, resume your learning path or take on the next challenge."
        actions={
          <>
            <Link to="/simulators" className="btn-primary">
              <FlaskConical className="size-4" />
              Choose a simulator
            </Link>
            <Link
              to={dashboard.continue ? `/lessons/${dashboard.continue.lessonId}` : '/academy'}
              className="btn-secondary"
            >
              <BookOpen className="size-4" />
              Continue path
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Record OEE"
          value={formatPercent(dashboard.bestOeePct, 1)}
          hint="Best session to date"
          icon={<Gauge className="size-4" />}
          tone="glow"
        />
        <MetricCard
          label="Simulations"
          value={formatNumber(dashboard.simulationsCompleted)}
          hint="Completed batches"
          icon={<Factory className="size-4" />}
          tone="emerald"
        />
        <MetricCard
          label="Challenges"
          value={`${dashboard.challengesPassed}/${dashboard.challengesTotal}`}
          hint="Passed with real data"
          icon={<Trophy className="size-4" />}
          tone="amber"
        />
        <MetricCard
          label="Experience"
          value={`${formatNumber(dashboard.xp)} XP`}
          hint={`${formatNumber(academy.completedLessons)} of ${formatNumber(academy.totalLessons)} lessons`}
          icon={<Sparkles className="size-4" />}
          tone="violet"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <section className="panel overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.05] px-5 py-4">
              <div>
                <p className="eyebrow">Next step</p>
                <h2 className="mt-1 text-lg font-semibold text-mist-50">Keep learning</h2>
              </div>
              <Link to="/academy" className="text-xs font-semibold text-glow-soft hover:underline">
                See the academy
              </Link>
            </div>

            {dashboard.continue ? (
              <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-glow/20 bg-glow/[0.07] text-glow-soft">
                  <GraduationCap className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-mist-500">
                    {dashboard.continue.pathTitle} · {dashboard.continue.courseTitle}
                  </p>
                  <p className="mt-1 truncate text-base font-semibold text-mist-100">
                    {dashboard.continue.lessonTitle}
                  </p>
                  <div className="mt-3 max-w-md">
                    <ProgressBar value={lessonPct} showLabel tone="glow" />
                  </div>
                </div>
                <Link to={`/lessons/${dashboard.continue.lessonId}`} className="btn-primary shrink-0">
                  Open lesson
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            ) : (
              <div className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <Award className="size-8 text-amber-300" />
                  <div>
                    <p className="font-semibold text-mist-100">Academy completed</p>
                    <p className="text-xs text-mist-500">Review any lesson whenever you like.</p>
                  </div>
                </div>
                <Link to="/academy" className="btn-secondary">
                  Explore paths
                </Link>
              </div>
            )}
          </section>

          {dashboard.activeSession ? (
            <section className="panel relative overflow-hidden p-5">
              <div className="pointer-events-none absolute -right-20 -top-20 size-56 rounded-full bg-cyan-500/10 blur-3xl" />
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="eyebrow">In production now</p>
                  <h2 className="mt-1 text-lg font-semibold text-mist-50">
                    {dashboard.activeSession.machineName}
                  </h2>
                  <p className="mt-1 font-mono text-xs uppercase tracking-widest text-mist-500">
                    {dashboard.activeSession.machineCode} · target {formatNumber(dashboard.activeSession.targetCount)} parts
                  </p>
                </div>
                <StatusPill status={dashboard.activeSession.status} />
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center grid-cols-1">
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="text-mist-500">Batch progress</span>
                    <span className="font-mono text-mist-100">
                      {formatNumber(dashboard.activeSession.totalCount)} /{' '}
                      {formatNumber(dashboard.activeSession.targetCount)}
                    </span>
                  </div>
                  <ProgressBar value={dashboard.activeSession.progressPercent} tone="glow" />
                  <div className="mt-3 flex flex-wrap gap-4 text-xs text-mist-500">
                    <span>
                      Good <span className="font-mono text-emerald-300">{formatNumber(dashboard.activeSession.goodCount)}</span>
                    </span>
                    <span>
                      Scrap <span className="font-mono text-rose-300">{formatNumber(dashboard.activeSession.scrapCount)}</span>
                    </span>
                    <span>
                      Profile{' '}
                      <span className="font-mono text-mist-300">
                        {faultProfiles.find((profile) => profile.value === dashboard.activeSession?.faultProfile)?.label ??
                          dashboard.activeSession.faultProfile}
                      </span>
                    </span>
                  </div>
                </div>
                <Link to={`/machines/${dashboard.activeSession.machineId}`} className="btn-primary">
                  <CirclePlay className="size-4" />
                  Control session
                </Link>
              </div>
            </section>
          ) : (
            <section className="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-glow-soft">
                  <Factory className="size-5" />
                </span>
                <div>
                  <p className="font-semibold text-mist-100">The plant is idle</p>
                  <p className="text-xs text-mist-500">Start a batch on one of the three virtual machines.</p>
                </div>
              </div>
              <Link to="/machines" className="btn-primary">
                Start simulation
                <ArrowRight className="size-4" />
              </Link>
            </section>
          )}

          <section className="panel">
            <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-4">
              <div>
                <p className="eyebrow">Practise now</p>
                <h2 className="mt-1 text-lg font-semibold text-mist-50">Simulators</h2>
              </div>
              <Link to="/simulators" className="text-xs font-semibold text-glow-soft hover:underline">
                See the catalogue
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2">
              {simulators
                .filter((simulator) => simulator.status === 'available')
                .map((simulator) => {
                  const Icon = simulatorIcons[simulator.icon] ?? FlaskConical
                  return (
                    <Link
                      key={simulator.slug}
                      to={simulatorHref(simulator)}
                      className="group flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 transition hover:border-glow/30 hover:bg-white/[0.04]"
                    >
                      <span
                        className={clsx(
                          'flex size-9 shrink-0 items-center justify-center rounded-lg border',
                          accentStyles[simulator.accent],
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-mist-100">{simulator.title}</span>
                        <span className="block truncate text-xs text-mist-500">{simulator.tagline}</span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-mist-700 transition group-hover:translate-x-0.5 group-hover:text-glow-soft" />
                    </Link>
                  )
                })}
            </div>
          </section>

          <section className="panel">
            <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-4">
              <div>
                <p className="eyebrow">Plant</p>
                <h2 className="mt-1 text-lg font-semibold text-mist-50">Virtual machines</h2>
              </div>
              <Link to="/machines" className="text-xs font-semibold text-glow-soft hover:underline">
                See all
              </Link>
            </div>

            <div className="divide-y divide-white/[0.05]">
              {machines.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-mist-500">
                  {machinesQuery.isLoading ? 'Loading machines…' : 'No machines registered.'}
                </p>
              ) : (
                machines.map((machine) => {
                  return (
                    <Link
                      key={machine.id}
                      to={`/machines/${machine.id}`}
                      className="flex items-center gap-4 px-5 py-4 transition hover:bg-white/[0.02]"
                    >
                      {machine.liveOee ? (
                        <OeeGauge value={machine.liveOee.oeePct} size={62} label="OEE" />
                      ) : (
                        // No session running: there is no OEE to show, and 0 % in red reads as a failure.
                        <span className="flex size-[62px] shrink-0 flex-col items-center justify-center rounded-full border border-white/10 text-mist-500">
                          <span className="font-mono text-sm">—</span>
                          <span className="text-xs uppercase tracking-widest">OEE</span>
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-mist-100">{machine.name}</p>
                          <StatusPill status={machine.state} />
                        </div>
                        <p className="mt-0.5 font-mono text-xs uppercase tracking-widest text-mist-500">
                          {machine.code} · {machine.controller}
                        </p>
                        {machine.activeSession ? (
                          <div className="mt-2 max-w-sm">
                            <ProgressBar value={machine.activeSession.progressPercent} />
                          </div>
                        ) : null}
                      </div>
                      <ChevronRight className="size-4 shrink-0 text-mist-700" />
                    </Link>
                  )
                })
              )}
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section className="panel overflow-hidden">
            <div className="border-b border-white/[0.05] px-5 py-4">
              <p className="eyebrow">Active challenge</p>
              <h2 className="mt-1 text-lg font-semibold text-mist-50">Next challenge</h2>
            </div>

            {dashboard.nextChallenge ? (
              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <Target className="size-5 text-amber-300" />
                  <span className="chip border-white/10 bg-white/[0.04] text-mist-300">
                    {difficultyLabels[dashboard.nextChallenge.difficulty] ?? dashboard.nextChallenge.difficulty}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-mist-100">{dashboard.nextChallenge.title}</h3>
                <p className="mt-2 line-clamp-3 text-sm text-mist-500">{dashboard.nextChallenge.description}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {dashboard.nextChallenge.criteria.slice(0, 2).map((criterion) => (
                    <span key={criterion.metric} className="chip border-amber-400/20 bg-amber-400/[0.06] text-amber-200">
                      {criterion.label}
                    </span>
                  ))}
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-white/[0.05] pt-4">
                  <span className="text-xs text-mist-500">+{dashboard.nextChallenge.xpReward} XP</span>
                  <Link to="/challenges" className="btn-secondary px-3 py-2 text-xs">
                    See challenge
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="px-5 py-8 text-center">
                <Trophy className="mx-auto size-8 text-amber-300" />
                <p className="mt-3 text-sm font-semibold text-mist-100">All challenges passed</p>
                <p className="mt-1 text-xs text-mist-500">Keep improving your OEE to climb the ranking.</p>
              </div>
            )}
          </section>

          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-4">
              <div>
                <p className="eyebrow">History</p>
                <h2 className="mt-1 text-lg font-semibold text-mist-50">Recent activity</h2>
              </div>
            </div>
            {dashboard.recentSessions.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-mist-500">No sessions yet.</p>
            ) : (
              <ul className="divide-y divide-white/[0.05]">
                {dashboard.recentSessions.map((session) => (
                  <li key={session.id}>
                    <Link
                      to={`/machines/${session.machineId}`}
                      className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-white/[0.02]"
                    >
                      <span className="size-1.5 shrink-0 rounded-full bg-glow/70" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-xs font-semibold text-mist-100">{session.machineCode}</p>
                          <StatusPill status={session.status} className="px-1.5 py-0.5 text-xs" />
                        </div>
                        <p className="mt-0.5 text-xs text-mist-500">
                          {formatNumber(session.goodCount)} good · {relativeTime(session.startedAt)}
                        </p>
                      </div>
                      <span className="font-mono text-xs text-mist-300">{formatPercent(session.progressPercent, 0)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">Academy</p>
                <h2 className="mt-1 text-lg font-semibold text-mist-50">Your courses by path</h2>
              </div>
              <span className="font-mono text-sm text-glow-soft">{lessonPct.toFixed(0)}%</span>
            </div>
            <ProgressBar value={lessonPct} className="mt-4" />
            <div className="mt-4 space-y-3">
              {academy.courses.map((course, index) => {
                const pct = course.lessonCount > 0 ? (course.completedLessons / course.lessonCount) * 100 : 0
                const newPath = index === 0 || academy.courses[index - 1].pathTitle !== course.pathTitle
                return (
                  <div key={course.courseId}>
                    {newPath ? (
                      <p className="mb-1.5 mt-3 text-xs font-semibold uppercase tracking-[0.14em] text-mist-500 first:mt-0">
                        {course.pathTitle}
                      </p>
                    ) : null}
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-mist-300">{course.title}</span>
                      <span className="font-mono text-mist-500">
                        {course.completedLessons}/{course.lessonCount}
                      </span>
                    </div>
                    <ProgressBar value={pct} tone={course.completed ? 'emerald' : 'glow'} />
                  </div>
                )
              })}
            </div>
            <div className="mt-4 flex items-center gap-2 border-t border-white/[0.05] pt-4 text-xs text-mist-500">
              <GraduationCap className="size-3.5" />
              {academy.assessmentsPassed === 1 ? '1 assessment passed' : `${formatNumber(academy.assessmentsPassed)} assessments passed`} ·{' '}
              {academy.completedCourses === 1 ? '1 course completed' : `${formatNumber(academy.completedCourses)} courses completed`}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
