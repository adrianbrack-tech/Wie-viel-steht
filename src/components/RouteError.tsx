import { useEffect } from 'react'
import { isRouteErrorResponse, useRouteError } from 'react-router'
import { isChunkLoadError, reloadOnce, reloadedRecently } from '../lib/reload.ts'
import { AppLoading } from './States.tsx'

/**
 * Last line of defence instead of React Router's raw error screen. When a new
 * version was deployed while the app was open, parts of the old version are
 * gone – reloading fixes that, so it happens automatically (once).
 */
export function RouteError() {
  const error = useRouteError()
  const outdated = isChunkLoadError(error)
  const reloading = outdated && !reloadedRecently()

  useEffect(() => {
    if (reloading) reloadOnce()
    else console.error(error)
  }, [reloading, error])

  if (reloading) return <AppLoading />

  const notFound = isRouteErrorResponse(error) && error.status === 404
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg px-6 text-center text-ink">
      <p className="text-5xl" aria-hidden="true">
        {notFound ? '🤷' : '🔄'}
      </p>
      <h1 className="text-xl font-bold">{notFound ? 'Seite nicht gefunden' : 'Da ist etwas schiefgelaufen'}</h1>
      <p className="max-w-sm text-sm text-ink-2">
        {outdated
          ? 'Die App wurde aktualisiert. Bitte einmal neu laden, dann geht es weiter.'
          : 'Bitte neu laden. Hilft das nicht, die App einmal ganz schliessen und wieder öffnen.'}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink"
        >
          Neu laden
        </button>
        <a href="/" className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold hover:bg-surface-3">
          Zur Startseite
        </a>
      </div>
    </main>
  )
}

