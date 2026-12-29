const RELOAD_KEY = 'simulab.stale-build-reload'
/** Do not reload again within this window, so a chunk that is genuinely missing cannot cause a reload loop. */
const RELOAD_COOLDOWN_MS = 30_000

/** True for the error a browser raises when a lazily loaded chunk of a previous release no longer exists. */
export function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '')
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(message)
}

/**
 * After a deploy, an open tab still runs the old build and asks for chunk files that were replaced. Reloading
 * fetches the new build. Returns false when a reload already happened moments ago (the caller shows an error).
 */
export function reloadForNewBuild(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
    if (Date.now() - last < RELOAD_COOLDOWN_MS) return false
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  } catch {
    // Storage unavailable (private mode): still reload once.
  }
  window.location.reload()
  return true
}
