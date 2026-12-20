/**
 * Tiny in-memory cache with request de-duplication and stale fallback.
 *
 * Serverless instances are reused between invocations, so this keeps the
 * number of upstream requests low even when many clients poll at once. When
 * the upstream fails, a stale value (up to `staleMs` old) is served instead
 * of an error.
 */

interface Entry {
  value?: unknown
  storedAt: number
  expiresAt: number
  pending?: Promise<unknown>
}

const MAX_ENTRIES = 300
const store = new Map<string, Entry>()

export interface CacheOptions {
  ttlMs: number
  staleMs?: number
}

export async function cached<T>(
  key: string,
  { ttlMs, staleMs = 10 * 60_000 }: CacheOptions,
  load: () => Promise<T>,
): Promise<T> {
  const now = Date.now()
  const entry = store.get(key)

  if (entry && 'value' in entry && entry.expiresAt > now) return entry.value as T
  if (entry?.pending) return entry.pending as Promise<T>

  const pending = load()
    .then((value) => {
      store.set(key, { value, storedAt: Date.now(), expiresAt: Date.now() + ttlMs })
      prune()
      return value
    })
    .catch((error: unknown) => {
      const previous = store.get(key)
      if (previous && 'value' in previous && Date.now() - previous.storedAt < staleMs) {
        store.set(key, { value: previous.value, storedAt: previous.storedAt, expiresAt: previous.expiresAt })
        return previous.value as T
      }
      store.delete(key)
      throw error
    })

  store.set(key, { ...entry, storedAt: entry?.storedAt ?? now, expiresAt: entry?.expiresAt ?? 0, pending })
  return pending
}

function prune() {
  if (store.size <= MAX_ENTRIES) return
  const oldest = [...store.entries()]
    .filter(([, entry]) => !entry.pending)
    .sort((a, b) => a[1].storedAt - b[1].storedAt)
    .slice(0, store.size - MAX_ENTRIES)
  for (const [key] of oldest) store.delete(key)
}

/** For tests. */
export function clearCache() {
  store.clear()
}
