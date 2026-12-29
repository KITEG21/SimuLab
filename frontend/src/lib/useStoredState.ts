import { useState } from 'react'

/**
 * useState that remembers its value in localStorage (a per-viewer convenience such as the chosen role).
 * Storage can be unavailable (private mode, blocked site data), so every access falls back silently.
 */
export function useStoredState<T extends string>(key: string, fallback: T, allowed: readonly T[]) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key) as T | null
      return stored && allowed.includes(stored) ? stored : fallback
    } catch {
      return fallback
    }
  })

  const update = (next: T) => {
    setValue(next)
    try {
      localStorage.setItem(key, next)
    } catch {
      // Not persisting is fine: the choice still applies for this visit.
    }
  }

  return [value, update] as const
}
