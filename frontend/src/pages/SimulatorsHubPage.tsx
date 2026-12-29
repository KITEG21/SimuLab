import { clsx } from 'clsx'
import { ArrowRight, Layers } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePaths } from '../api/queries'
import { PageHeader } from '../components/ui'
import { simulators } from '../simulators/registry'
import { categoryLabels, type SimulatorCategory } from '../simulators/types'
import { accentStyles, simulatorHref, simulatorIcons } from '../simulators/visuals'

export function SimulatorsHubPage() {
  const categories = Object.keys(categoryLabels) as SimulatorCategory[]
  const pathsBySlug = new Map((usePaths().data ?? []).map((path) => [path.slug, path]))

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Simuladores"
        title="Aprende practicando"
        description="Entornos virtuales para experimentar con proyectos que no se pueden montar con solo un portátil: plantas industriales, laboratorios de biología y más."
      />
      {categories.map((category) => {
        const items = simulators.filter((simulator) => simulator.category === category)
        if (items.length === 0) return null
        return (
          <section key={category} className="space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-mist-500">
              {categoryLabels[category]}
            </h2>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {items.map((simulator) => {
                const Icon = simulatorIcons[simulator.icon] ?? Layers
                const available = simulator.status === 'available'
                return (
                  <Link
                    key={simulator.slug}
                    to={simulatorHref(simulator)}
                    className="panel-interactive group flex flex-col gap-4 p-5"
                  >
                    <div className="flex items-start justify-between">
                      <span
                        className={clsx(
                          'flex size-11 items-center justify-center rounded-xl border',
                          accentStyles[simulator.accent],
                        )}
                      >
                        <Icon className="size-5" />
                      </span>
                      <span
                        className={clsx(
                          'chip',
                          available
                            ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                            : 'border-white/10 bg-white/[0.04] text-mist-500',
                        )}
                      >
                        {available ? 'Disponible' : 'Próximamente'}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-semibold text-mist-50">{simulator.title}</h3>
                      <p className="mt-1 text-sm text-mist-500">{simulator.tagline}</p>
                    </div>
                    {pathsBySlug.get(simulator.slug) ? (
                      <p className="text-xs text-mist-500">
                        Lecciones: {pathsBySlug.get(simulator.slug)!.completedLessons}/
                        {pathsBySlug.get(simulator.slug)!.lessonCount}
                      </p>
                    ) : null}
                    {simulator.modules ? (
                      <div className="flex flex-wrap gap-1.5">
                        {simulator.modules.map((module) => (
                          <span key={module.name} className="chip border-white/10 bg-white/[0.03] text-mist-300">
                            {module.name}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <span className="mt-auto inline-flex items-center gap-1.5 text-sm text-glow-soft">
                      {available ? 'Abrir simulador' : 'Ver detalles'}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
