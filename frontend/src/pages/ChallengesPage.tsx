import { clsx } from 'clsx'
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Flag,
  Gauge,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import type { ChallengeSubmitResult } from '../api/types'
import { useChallengeAttempts, useChallenges, useChallengeMetrics, useSubmitChallenge } from '../api/queries'
import { LessonMarkdown } from '../components/lesson-widgets/LessonMarkdown'
import { useToast } from '../components/toast-context'
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MetricCard,
  PageHeader,
  ProgressBar,
  StatusPill,
} from '../components/ui'
import {
  difficultyLabels,
  formatDateTime,
  formatDuration,
  formatNumber,
  relativeTime,
} from '../lib/format'

const comparisonLabels: Record<string, string> = {
  gte: '≥',
  gt: '>',
  lte: '≤',
  lt: '<',
  eq: '=',
  neq: '≠',
}

const booleanMetrics = new Set(['hasbreakdown', 'recoveredfrombreakdown'])

function formatMetric(metric: string, value: number): string {
  if (metric.endsWith('Pct')) return `${value.toFixed(1)}%`
  if (metric.endsWith('Seconds')) return formatDuration(value)
  if (booleanMetrics.has(metric.toLowerCase()) || metric.startsWith('Profile:')) return value >= 1 ? 'Sí' : 'No'
  return formatNumber(value)
}

const comparisonLabel = (comparison: string) => comparisonLabels[comparison.toLowerCase()] ?? comparison

const isBooleanMetric = (metric: string) => booleanMetrics.has(metric.toLowerCase()) || metric.startsWith('Profile:')

/** "≥ 15", or "Sí" / "No" for yes-no criteria such as the fault profile or "no critical stops". */
function criterionTarget(criterion: { metric: string; comparison: string; target: number }) {
  if (isBooleanMetric(criterion.metric)) {
    // Booleans are stored as 1/0: "≥ 1" asks for yes, "≤ 0" asks for no.
    return criterion.target >= 1 ? 'Sí' : 'No'
  }
  return `${comparisonLabel(criterion.comparison)} ${formatMetric(criterion.metric, criterion.target)}`
}

export function ChallengesPage() {
  const challengesQuery = useChallenges()
  const metricsQuery = useChallengeMetrics()
  const attemptsQuery = useChallengeAttempts()
  const submitChallenge = useSubmitChallenge()
  const toast = useToast()
  const [result, setResult] = useState<ChallengeSubmitResult | null>(null)

  if (challengesQuery.isLoading) {
    return <LoadingState label="Preparando los retos…" />
  }

  if (challengesQuery.isError || !challengesQuery.data) {
    return (
      <ErrorState
        message={challengesQuery.error instanceof Error ? challengesQuery.error.message : undefined}
        onRetry={() => void challengesQuery.refetch()}
      />
    )
  }

  const challenges = challengesQuery.data
  const metrics = metricsQuery.data
  const attempts = attemptsQuery.data ?? []
  const passed = challenges.filter((challenge) => challenge.passed).length
  const totalXp = challenges.reduce((sum, challenge) => sum + challenge.xpReward, 0)
  const earnedXp = challenges.filter((challenge) => challenge.passed).reduce((sum, challenge) => sum + challenge.xpReward, 0)

  function handleSubmit(slug: string) {
    submitChallenge.mutate(slug, {
      onSuccess: (value) => {
        setResult(value)
        toast.push(value.passed ? '¡Reto superado!' : 'Reto evaluado', {
          tone: value.passed ? 'success' : 'info',
          description: value.passed
            ? `Puntuación ${value.score}% · +${challenges.find((item) => item.slug === slug)?.xpReward ?? 0} XP`
            : `Puntuación ${value.score}%. Revisa los criterios y vuelve a intentarlo.`,
        })
      },
      onError: (error) =>
        toast.push('No se pudo evaluar el reto', {
          tone: 'error',
          description: error instanceof Error ? error.message : undefined,
        }),
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Desafíos"
        title="Retos de planta"
        description="Demuestra lo aprendido resolviendo situaciones reales de producción. Cada reto se evalúa sobre una orden completada (o varias, si lo pide): los resultados finales de esa orden deben cumplir todos los criterios a la vez."
        actions={
          <span className="chip border-amber-400/25 bg-amber-400/10 text-amber-200">
            <Trophy className="size-3.5" />
            {passed}/{challenges.length} superados
          </span>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Retos superados"
          value={`${passed}/${challenges.length}`}
          icon={<Award className="size-4" />}
          tone="emerald"
        />
        <MetricCard
          label="XP de retos"
          value={formatNumber(earnedXp)}
          hint={`de ${formatNumber(totalXp)} disponibles`}
          icon={<Sparkles className="size-4" />}
          tone="amber"
        />
        <MetricCard
          label="Mejor OEE final"
          value={metrics ? `${metrics.bestOeePct.toFixed(1)}%` : '—'}
          icon={<Gauge className="size-4" />}
          tone="glow"
        />
        <MetricCard
          label="Sesiones completadas"
          value={metrics ? formatNumber(metrics.sessionsCompleted) : '—'}
          icon={<ClipboardCheck className="size-4" />}
          tone="violet"
        />
      </div>

      {result ? <AttemptResultCard result={result} onClose={() => setResult(null)} /> : null}

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {challenges.map((challenge) => {
          const isSubmitting = submitChallenge.isPending && submitChallenge.variables === challenge.slug
          return (
            <article
              key={challenge.id}
              className={clsx(
                'panel flex flex-col overflow-hidden',
                challenge.passed && 'border-emerald-400/20',
              )}
            >
              <div className="flex items-start justify-between gap-3 border-b border-white/[0.05] px-5 py-4">
                <div className="flex items-start gap-3">
                  <span
                    className={clsx(
                      'flex size-10 shrink-0 items-center justify-center rounded-xl border',
                      challenge.passed
                        ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
                        : 'border-white/10 bg-white/[0.03] text-glow-soft',
                    )}
                  >
                    {challenge.passed ? <CheckCircle2 className="size-5" /> : <Flag className="size-5" />}
                  </span>
                  <div>
                    <h2 className="text-base font-semibold text-mist-50">{challenge.title}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-mist-500">
                      <span className="chip border-white/10 bg-white/[0.03] px-2 py-0.5">
                        {difficultyLabels[challenge.difficulty] ?? challenge.difficulty}
                      </span>
                      <span className="font-mono uppercase tracking-wider">+{challenge.xpReward} XP</span>
                      {challenge.attempts > 0 ? (
                        <span>
                          {challenge.attempts} intento{challenge.attempts === 1 ? '' : 's'} · mejor {challenge.bestScore.toFixed(0)}%
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
                {challenge.passed ? <StatusPill status="Completed" label="Superado" /> : null}
              </div>

              <div className="flex-1 space-y-4 px-5 py-4">
                <p className="text-sm leading-6 text-mist-300">{challenge.description}</p>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-mist-500">Briefing</p>
                  <div className="prose-cnc prose-compact mt-1">
                    <LessonMarkdown content={challenge.briefing} />
                  </div>
                </div>

                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-mist-500">
                    <Target className="size-3" />
                    Criterios
                  </p>
                  <ul className="space-y-1.5">
                    {challenge.criteria.map((criterion) => (
                      <li
                        key={`${challenge.slug}-${criterion.metric}`}
                        className="flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="text-mist-500">{criterion.label}</span>
                        <span className="font-mono text-mist-100">{criterionTarget(criterion)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-white/[0.05] px-5 py-3.5">
                <span className="text-xs text-mist-500">
                  {challenge.passed && challenge.passedAt
                    ? `Superado ${relativeTime(challenge.passedAt)}`
                    : 'Se evalúa con tus órdenes completadas'}
                </span>
                <button
                  type="button"
                  className={clsx(challenge.passed ? 'btn-secondary' : 'btn-primary')}
                  onClick={() => handleSubmit(challenge.slug)}
                  disabled={submitChallenge.isPending}
                >
                  {challenge.passed ? <RotateCcw className="size-4" /> : <Trophy className="size-4" />}
                  {isSubmitting ? 'Evaluando…' : challenge.passed ? 'Repetir' : 'Evaluar reto'}
                </button>
              </div>
            </article>
          )
        })}
      </div>

      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-4">
          <div>
            <p className="eyebrow">Registro</p>
            <h2 className="mt-1 text-lg font-semibold text-mist-50">Intentos recientes</h2>
          </div>
          <span className="chip border-white/10 bg-white/[0.03] text-mist-500">
            <Clock3 className="size-3.5" />
            {attempts.length}
          </span>
        </div>

        {attemptsQuery.isLoading ? (
          <p className="px-5 py-8 text-center text-sm text-mist-500">Cargando intentos…</p>
        ) : attempts.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="Sin intentos todavía"
              description="Evalúa tu primer reto para empezar a construir tu historial."
              icon={<Trophy className="size-5" />}
            />
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {attempts.slice(0, 10).map((attempt) => (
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
                  <p className="truncate text-sm font-medium text-mist-100">{attempt.challengeTitle}</p>
                  <p className="text-xs text-mist-500">{formatDateTime(attempt.completedAt)}</p>
                </div>
                <div className="w-28">
                  <ProgressBar
                    value={attempt.score}
                    tone={attempt.passed ? 'emerald' : 'rose'}
                    showLabel
                  />
                </div>
                <span
                  className={clsx(
                    'chip',
                    attempt.passed
                      ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
                      : 'border-white/10 bg-white/[0.04] text-mist-500',
                  )}
                >
                  {attempt.passed ? 'Superado' : 'Fallido'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function AttemptResultCard({ result, onClose }: { result: ChallengeSubmitResult; onClose: () => void }) {
  return (
    <section
      className={clsx(
        'panel overflow-hidden',
        result.passed ? 'border-emerald-400/25' : 'border-amber-400/20',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div className="flex items-center gap-3">
          <span
            className={clsx(
              'flex size-11 items-center justify-center rounded-xl border',
              result.passed
                ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
                : 'border-amber-400/25 bg-amber-400/10 text-amber-300',
            )}
          >
            {result.passed ? <Trophy className="size-5" /> : <Target className="size-5" />}
          </span>
          <div>
            <p className="text-sm font-semibold text-mist-50">
              {result.passed ? 'Reto superado' : 'Aún no superado'}
            </p>
            <p className="text-xs text-mist-500">
              Puntuación {result.score}% · {formatDateTime(result.completedAt)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-36">
            <ProgressBar value={result.score} tone={result.passed ? 'emerald' : 'amber'} showLabel />
          </div>
          <button type="button" className="btn-ghost px-2" onClick={onClose}>
            Cerrar
          </button>
        </div>
      </div>

      <div className="grid gap-2 border-t border-white/[0.05] px-5 py-4 sm:grid-cols-2 xl:grid-cols-3">
        {result.criteria.map((criterion) => (
          <div
            key={criterion.metric}
            className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs"
          >
            <div className="flex items-center gap-2">
              {criterion.passed ? (
                <CheckCircle2 className="size-3.5 text-emerald-300" />
              ) : (
                <XCircle className="size-3.5 text-rose-300" />
              )}
              <span className="text-mist-500">{criterion.label}</span>
            </div>
            <span className="font-mono text-mist-100">
              {formatMetric(criterion.metric, criterion.actual)} / {criterionTarget(criterion)}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

