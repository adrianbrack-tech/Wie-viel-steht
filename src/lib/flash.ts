import { useSyncExternalStore } from 'react'

/** Matches that just had a goal – rows highlight briefly. */
const FLASH_MS = 2_500

let flashing: ReadonlySet<string> = new Set()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())

export function flashMatches(ids: string[]) {
  if (!ids.length) return
  flashing = new Set([...flashing, ...ids])
  emit()
  window.setTimeout(() => {
    const next = new Set(flashing)
    for (const id of ids) next.delete(id)
    flashing = next
    emit()
  }, FLASH_MS)
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useFlashing = (): ReadonlySet<string> =>
  useSyncExternalStore(subscribe, () => flashing, () => flashing)
