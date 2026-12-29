import { useSearchParams } from 'react-router-dom'

const COMPLETED_KEY = 'simulab.tours-completed'

export function readCompletedTours(): string[] {
  try {
    const raw = localStorage.getItem(COMPLETED_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

function markCompleted(tourId: string) {
  try {
    const done = new Set(readCompletedTours())
    done.add(tourId)
    localStorage.setItem(COMPLETED_KEY, JSON.stringify([...done]))
  } catch {
    // Completion badges are a convenience; losing them is harmless.
  }
}

/** A tour is active while the URL carries `?tour=<id>`, so the Tutorial page can deep-link into any screen. */
export function useTour(tourId: string) {
  const [params, setParams] = useSearchParams()
  const active = params.get('tour') === tourId

  const start = () => {
    const next = new URLSearchParams(params)
    next.set('tour', tourId)
    setParams(next)
  }

  const close = (completed: boolean) => {
    if (completed) markCompleted(tourId)
    const next = new URLSearchParams(params)
    next.delete('tour')
    setParams(next, { replace: true })
  }

  return { active, start, close }
}
