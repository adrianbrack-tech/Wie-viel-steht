import { useSyncExternalStore } from 'react'

/**
 * Minimal persistent store on top of localStorage that stays in sync across
 * tabs and is safe to read during render (useSyncExternalStore).
 */
export function createPersistentStore<T>(key: string, fallback: T, sanitize: (value: unknown) => T) {
  const listeners = new Set<() => void>()
  let state = read()

  function read(): T {
    try {
      const raw = localStorage.getItem(key)
      return raw ? sanitize(JSON.parse(raw)) : fallback
    } catch {
      return fallback
    }
  }

  function set(update: T | ((previous: T) => T)) {
    state = typeof update === 'function' ? (update as (previous: T) => T)(state) : update
    try {
      localStorage.setItem(key, JSON.stringify(state))
    } catch {
      // Private mode or quota exceeded – keep the in-memory value.
    }
    for (const listener of listeners) listener()
  }

  function subscribe(listener: () => void) {
    listeners.add(listener)
    const onStorage = (event: StorageEvent) => {
      if (event.key !== key) return
      state = read()
      listener()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(listener)
      window.removeEventListener('storage', onStorage)
    }
  }

  const get = () => state

  function useStore(): T {
    return useSyncExternalStore(subscribe, get, () => fallback)
  }

  return { get, set, subscribe, useStore }
}
