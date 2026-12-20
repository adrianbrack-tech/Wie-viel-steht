const RELOAD_KEY = 'wvs:reloaded-at'

/**
 * Reloads the page, but at most once within 30 s, so a broken deployment
 * cannot trap the app in a reload loop. Returns false when it did not reload.
 */
export function reloadOnce(): boolean {
  if (reloadedRecently()) return false
  try {
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  } catch {
    // Storage unavailable – reload anyway.
  }
  window.location.reload()
  return true
}

export function reloadedRecently(): boolean {
  try {
    return Date.now() - Number(sessionStorage.getItem(RELOAD_KEY) ?? 0) < 30_000
  } catch {
    return false
  }
}

/** Errors browsers raise when a lazily loaded part of the app no longer exists on the server. */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '')
  return /dynamically imported module|importing a module script failed|module script|mime type|unable to preload|failed to fetch/i.test(
    message,
  )
}
