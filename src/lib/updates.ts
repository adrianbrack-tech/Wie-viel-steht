import type { DataRouter } from 'react-router'
import { registerSW } from 'virtual:pwa-register'

/**
 * Keeps the app on the deployed version. A new service worker activates right
 * away and removes the files of the old version, so the running page has to
 * reload. To not interrupt reading, that happens while the app is in the
 * background or with the next tap on a link.
 */
export function startUpdates(router: Pick<DataRouter, 'subscribe'>) {
  let reloadPending = false

  registerSW({
    immediate: true,
    onNeedReload() {
      if (document.visibilityState === 'hidden') window.location.reload()
      else reloadPending = true
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return
      // Installed apps stay open for days: look for a new version regularly and on every return.
      const check = () => {
        if (navigator.onLine) void registration.update().catch(() => undefined)
      }
      setInterval(check, 30 * 60_000)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
    },
  })

  document.addEventListener('visibilitychange', () => {
    if (reloadPending && document.visibilityState === 'hidden') window.location.reload()
  })

  router.subscribe((state) => {
    const target = state.navigation.location
    if (!reloadPending || state.navigation.state !== 'loading' || !target) return
    reloadPending = false
    window.location.assign(target.pathname + target.search + target.hash)
  })
}
