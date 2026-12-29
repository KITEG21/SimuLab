import { clsx } from 'clsx'
import { CheckCircle2, Factory, Keyboard, Layers, MousePointerClick, Play, Radio } from 'lucide-react'
import type { ComponentType } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMachines } from '../api/queries'
import { PageHeader } from '../components/ui'
import { cncMachineTour, dmsTour, iiotLabTour } from '../tutorial/tours'
import type { TourDefinition } from '../tutorial/types'
import { readCompletedTours } from '../tutorial/useTour'

interface TourCard {
  tour: TourDefinition
  icon: ComponentType<{ className?: string }>
  accent: string
  /** Screen the tour runs on; null while it cannot be resolved yet. */
  route: string | null
}

export function TutorialPage() {
  const navigate = useNavigate()
  const machinesQuery = useMachines()
  const completed = new Set(readCompletedTours())
  const machines = machinesQuery.data ?? []
  // Prefer an idle machine so the operator view shows the start form the tour talks about.
  const machine = machines.find((item) => !item.activeSession) ?? machines[0]

  const cards: TourCard[] = [
    {
      tour: cncMachineTour,
      icon: Factory,
      accent: 'border-cyan-400/25 bg-cyan-400/10 text-cyan-300',
      route: machine ? `/machines/${machine.id}` : null,
    },
    {
      tour: iiotLabTour,
      icon: Radio,
      accent: 'border-violet-400/25 bg-violet-400/10 text-violet-300',
      route: '/lab',
    },
    {
      tour: dmsTour,
      icon: Layers,
      accent: 'border-amber-400/25 bg-amber-400/10 text-amber-300',
      route: '/simulators/dms-platform',
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Tutorial"
        title="Learn to read every screen"
        description="Guided tours over the real screens: each area lights up and a bubble explains what it does and why it exists in a plant."
      />

      <section className="panel grid gap-4 p-5 sm:grid-cols-3 grid-cols-1">
        <div className="flex gap-3">
          <MousePointerClick className="mt-0.5 size-5 shrink-0 text-glow-soft" />
          <p className="text-sm text-mist-300">
            <span className="font-semibold text-mist-100">The real screen behind it.</span> The tour opens the machine or
            the lab and dims everything except the area it explains.
          </p>
        </div>
        <div className="flex gap-3">
          <Layers className="mt-0.5 size-5 shrink-0 text-glow-soft" />
          <p className="text-sm text-mist-300">
            <span className="font-semibold text-mist-100">What and why.</span> Each bubble says what the area shows and the
            reason it exists in an industrial system.
          </p>
        </div>
        <div className="flex gap-3">
          <Keyboard className="mt-0.5 size-5 shrink-0 text-glow-soft" />
          <p className="text-sm text-mist-300">
            <span className="font-semibold text-mist-100">At your own pace.</span> Use the buttons or the ← → arrows; Esc to
            exit. You can also open it with the “Tutorial” button on each screen.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {cards.map(({ tour, icon: Icon, accent, route }) => {
          const done = completed.has(tour.id)
          const topics = tour.steps.filter((step) => step.target)
          return (
            <section key={tour.id} className="panel flex flex-col gap-4 p-5">
              <div className="flex items-start justify-between">
                <span className={clsx('flex size-11 items-center justify-center rounded-xl border', accent)}>
                  <Icon className="size-5" />
                </span>
                {done ? (
                  <span className="chip border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
                    <CheckCircle2 className="size-3.5" /> Completed
                  </span>
                ) : (
                  <span className="chip border-white/10 bg-white/[0.03] text-mist-500">{tour.steps.length} steps</span>
                )}
              </div>
              <div>
                <h2 className="text-lg font-semibold text-mist-50">{tour.title}</h2>
                <p className="mt-1 text-sm text-mist-500">{tour.summary}</p>
              </div>
              <ul className="flex flex-wrap gap-1.5">
                {topics.map((step) => (
                  <li key={step.title} className="rounded-full border border-white/[0.07] bg-white/[0.02] px-2 py-0.5 text-xs text-mist-300">
                    {step.title}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className={clsx('mt-auto justify-center', done ? 'btn-secondary' : 'btn-primary')}
                disabled={!route}
                onClick={() => route && navigate(`${route}?tour=${tour.id}`)}
              >
                <Play className="size-4" />
                {route ? (done ? 'Replay tutorial' : 'Start tutorial') : 'Loading machines…'}
              </button>
            </section>
          )
        })}
      </div>
    </div>
  )
}
