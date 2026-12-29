import { AlertTriangle, RefreshCw } from 'lucide-react'
import { useEffect } from 'react'
import { isRouteErrorResponse, useRouteError } from 'react-router-dom'
import { isStaleChunkError, reloadForNewBuild } from '../lib/staleBuild'

/** Error screen for anything a route throws, instead of React Router's developer page. */
export function RouteErrorPage() {
  const error = useRouteError()
  const staleBuild = isStaleChunkError(error)

  // A new release was deployed while this tab was open: reload once to get it.
  useEffect(() => {
    if (staleBuild) reloadForNewBuild()
  }, [staleBuild])

  const title = staleBuild
    ? 'A new version of SimuLab is available'
    : isRouteErrorResponse(error) && error.status === 404
      ? 'This page does not exist'
      : 'Something went wrong'
  const message = staleBuild
    ? 'The app was updated while this tab was open. Reload to continue with the latest version.'
    : 'An unexpected error stopped this screen. Reloading usually fixes it; your progress is saved on the server.'

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-ink-950 px-4 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] text-amber-300">
        <AlertTriangle className="size-6" />
      </div>
      <div>
        <h1 className="text-xl font-semibold text-mist-50">{title}</h1>
        <p className="mt-2 max-w-md text-sm text-mist-500">{message}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
          <RefreshCw className="size-4" /> Reload
        </button>
        <a href="/" className="btn-secondary">
          Go to the dashboard
        </a>
      </div>
    </div>
  )
}
