import { clsx } from 'clsx'
import { CheckCircle2, ChevronDown, Circle, Compass, PartyPopper, RotateCcw, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { ProgressBar } from '../../components/ui'

export interface GuideStep {
  label: string
  /** Shown only for the current step, to say what to look at. */
  hint?: string
  /** Computed from the simulator state; once true the step stays ticked. */
  done: boolean
}

export interface Scenario {
  label: string
  description: string
  apply: () => void
}

/**
 * "What do I do here?" panel shared by every simulator: a short mission whose steps tick themselves
 * from the simulator state, one-click scenarios, and a reset to defaults.
 */
export function GuidePanel({
  steps,
  scenarios = [],
  onReset,
}: {
  steps: GuideStep[]
  scenarios?: Scenario[]
  onReset?: () => void
}) {
  const [achieved, setAchieved] = useState<ReadonlySet<string>>(() => new Set())
  const [open, setOpen] = useState(true)

  // Make progress sticky: moving a slider back must not un-tick a step the learner already did.
  // Updating state during render (not in an effect) is React's pattern for deriving from previous renders.
  const newlyDone = steps.filter((step) => step.done && !achieved.has(step.label)).map((step) => step.label)
  if (newlyDone.length > 0) setAchieved(new Set([...achieved, ...newlyDone]))

  const isDone = (step: GuideStep) => step.done || achieved.has(step.label)
  const doneCount = steps.filter(isDone).length
  const currentIndex = steps.findIndex((step) => !isDone(step))
  const finished = currentIndex === -1

  return (
    <section className="panel overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-5 py-3.5 text-left"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-glow/25 bg-glow/10 text-glow-soft">
          <Compass className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-mist-50">Quick guide</span>
          <span className="block truncate text-xs text-mist-500">
            {finished ? 'Completed! Try the scenarios or move on to the lessons.' : steps[currentIndex].label}
          </span>
        </span>
        <span className="hidden w-32 sm:block">
          <ProgressBar value={(doneCount / steps.length) * 100} tone={finished ? 'emerald' : 'glow'} />
        </span>
        <span className="font-mono text-xs text-mist-300">
          {doneCount}/{steps.length}
        </span>
        <ChevronDown className={clsx('size-4 text-mist-500 transition-transform', open && 'rotate-180')} />
      </button>

      {open ? (
        <div className="space-y-4 border-t border-white/[0.05] px-5 py-4">
          <ol className="grid grid-cols-1 gap-2 @2xl:grid-cols-2">
            {steps.map((step, index) => {
              const done = isDone(step)
              const current = index === currentIndex
              return (
                <li
                  key={step.label}
                  className={clsx(
                    'flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition',
                    done && 'border-emerald-400/20 bg-emerald-400/[0.05] text-mist-300',
                    current && 'border-glow/30 bg-glow/[0.06] text-mist-50',
                    !done && !current && 'border-white/[0.06] text-mist-500',
                  )}
                >
                  {done ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-300" />
                  ) : (
                    <Circle className={clsx('mt-0.5 size-4 shrink-0', current ? 'text-glow-soft' : 'text-mist-700')} />
                  )}
                  <span className="min-w-0">
                    <span className="block">
                      <span className="mr-1 font-mono text-xs text-mist-500">{index + 1}.</span>
                      {step.label}
                    </span>
                    {current && step.hint ? (
                      <span className="mt-0.5 block text-xs text-mist-300">{step.hint}</span>
                    ) : null}
                  </span>
                </li>
              )
            })}
          </ol>

          {finished ? (
            <p className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-2 text-sm text-emerald-200">
              <PartyPopper className="size-4" /> You have completed the guide. Now try a scenario and explain what you see.
            </p>
          ) : null}

          {scenarios.length > 0 || onReset ? (
            <div className="flex flex-wrap items-center gap-2">
              {scenarios.length > 0 ? (
                <span className="mr-1 flex items-center gap-1.5 text-xs text-mist-500">
                  <Sparkles className="size-3.5" /> Scenarios:
                </span>
              ) : null}
              {scenarios.map((scenario) => (
                <button
                  key={scenario.label}
                  type="button"
                  title={scenario.description}
                  className="btn-secondary px-3 py-1.5 text-xs"
                  onClick={scenario.apply}
                >
                  {scenario.label}
                </button>
              ))}
              {onReset ? (
                <button type="button" className="btn-ghost ml-auto px-3 py-1.5 text-xs" onClick={onReset}>
                  <RotateCcw className="size-3.5" /> Reset
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
