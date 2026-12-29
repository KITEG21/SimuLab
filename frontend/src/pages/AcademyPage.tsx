import { clsx } from 'clsx'
import { ArrowRight, BookOpen, Code2, Cog, Cpu, GraduationCap, Leaf, Network, Trophy } from 'lucide-react'
import type { ComponentType } from 'react'
import { Link } from 'react-router-dom'
import { usePaths } from '../api/queries'
import type { LearningPathSummary } from '../api/types'
import { findSimulator } from '../simulators/registry'
import { categoryLabels, type SimulatorCategory } from '../simulators/types'
import { ErrorState, LoadingState, PageHeader, ProgressBar } from '../components/ui'
import { formatNumber } from '../lib/format'

type IconComponent = ComponentType<{ className?: string }>

const pathIcons: Record<string, IconComponent> = {
  cog: Cog,
  code: Code2,
  chip: Cpu,
  network: Network,
  leaf: Leaf,
}

const accents: Record<string, { icon: string; bar: 'glow' | 'amber' | 'emerald' | 'violet'; text: string }> = {
  cyan: { icon: 'border-cyan-400/25 bg-cyan-400/10 text-cyan-300', bar: 'glow', text: 'text-cyan-300' },
  amber: { icon: 'border-amber-400/25 bg-amber-400/10 text-amber-300', bar: 'amber', text: 'text-amber-300' },
  emerald: {
    icon: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300',
    bar: 'emerald',
    text: 'text-emerald-300',
  },
  violet: { icon: 'border-violet-400/25 bg-violet-400/10 text-violet-300', bar: 'violet', text: 'text-violet-300' },
}

/** A path linked to a simulator takes its area from it; the core paths (CNC, automation, Industry 4.0) are manufacturing. */
const areaOf = (path: LearningPathSummary): SimulatorCategory => findSimulator(path.slug)?.category ?? 'manufacturing'

const areaDescriptions: Record<SimulatorCategory, string> = {
  manufacturing:
    'Mecanizado CNC, programación, metrología, automatización e Industria 4.0. Las lecciones enlazan con la planta virtual y el laboratorio IIoT.',
  biology: 'Modelos de genética, ecología y bioquímica, cada uno con su simulador interactivo.',
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

export function AcademyPage() {
  const pathsQuery = usePaths()

  if (pathsQuery.isLoading) {
    return <LoadingState label="Cargando rutas de aprendizaje…" />
  }

  if (pathsQuery.isError || !pathsQuery.data) {
    return (
      <ErrorState
        message={pathsQuery.error instanceof Error ? pathsQuery.error.message : undefined}
        onRetry={() => void pathsQuery.refetch()}
      />
    )
  }

  const paths = pathsQuery.data
  const areas = (Object.keys(categoryLabels) as SimulatorCategory[])
    .map((area) => ({ area, items: paths.filter((path) => areaOf(path) === area) }))
    .filter((group) => group.items.length > 0)
  const totalLessons = paths.reduce((sum, path) => sum + path.lessonCount, 0)
  const completedLessons = paths.reduce((sum, path) => sum + path.completedLessons, 0)
  const passedAssessments = paths.reduce((sum, path) => sum + path.passedAssessments, 0)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Academia"
        title="Rutas de aprendizaje"
        description="Itinerarios agrupados por área. Cada lección combina teoría con un widget o un simulador, y cada curso termina con una evaluación."
        actions={
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="chip border-white/10 bg-white/[0.03] text-mist-300">
              <BookOpen className="size-3.5" /> {formatNumber(totalLessons)} lecciones
            </span>
            <span className="chip border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-200">
              <GraduationCap className="size-3.5" /> {formatNumber(completedLessons)} completadas
            </span>
            <span className="chip border-amber-400/20 bg-amber-400/[0.06] text-amber-200">
              <Trophy className="size-3.5" /> {plural(passedAssessments, 'evaluación superada', 'evaluaciones superadas')}
            </span>
          </div>
        }
      />

      {areas.map(({ area, items }) => (
      <section key={area} className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-mist-300">{categoryLabels[area]}</h2>
          <p className="mt-1 max-w-3xl text-sm text-mist-500">{areaDescriptions[area]}</p>
        </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {items.map((path, index) => {
          const Icon = pathIcons[path.icon] ?? Cog
          const accent = accents[path.accent] ?? accents.cyan
          return (
            <Link key={path.id} to={`/academy/${path.slug}`} className="panel-interactive group flex flex-col p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className={clsx('flex size-12 items-center justify-center rounded-xl border', accent.icon)}>
                    <Icon className="size-5" />
                  </span>
                  <div>
                    <p className="font-mono text-xs uppercase tracking-[0.22em] text-mist-500">
                      Ruta {String(index + 1).padStart(2, '0')}
                    </p>
                    <h2 className="mt-0.5 text-lg font-semibold text-mist-50">{path.title}</h2>
                  </div>
                </div>
                <span className="chip border-white/10 bg-white/[0.03] text-mist-300">
                  {plural(path.courseCount, 'curso', 'cursos')}
                </span>
              </div>

              <p className="mt-4 flex-1 text-sm leading-6 text-mist-500">{path.description}</p>

              <div className="mt-5">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-mist-500">
                    {formatNumber(path.completedLessons)} de {formatNumber(path.lessonCount)} lecciones
                  </span>
                  <span className={clsx('font-mono font-semibold', accent.text)}>
                    {path.progressPercent.toFixed(0)}%
                  </span>
                </div>
                <ProgressBar value={path.progressPercent} tone={accent.bar} />
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.05] pt-4">
                <span className="text-xs text-mist-500">
                  {plural(path.passedAssessments, 'evaluación superada', 'evaluaciones superadas')}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-glow-soft transition group-hover:gap-2">
                  Explorar ruta
                  <ArrowRight className="size-3.5" />
                </span>
              </div>
            </Link>
          )
        })}
      </div>
      </section>
      ))}
    </div>
  )
}
