import { useSyncExternalStore } from 'react'
import type { Match } from '../../shared/types.ts'

export interface GoalToast {
  id: string
  match: Match
  scorer: 'home' | 'away'
  createdAt: number
}

const MAX_TOASTS = 3
const LIFETIME_MS = 8_000

let toasts: GoalToast[] = []
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())

export function pushGoalToast(match: Match, scorer: 'home' | 'away') {
  const toast: GoalToast = { id: `${match.id}-${match.homeScore}-${match.awayScore}`, match, scorer, createdAt: Date.now() }
  if (toasts.some((entry) => entry.id === toast.id)) return
  toasts = [toast, ...toasts].slice(0, MAX_TOASTS)
  emit()
  window.setTimeout(() => dismissToast(toast.id), LIFETIME_MS)
}

export function dismissToast(id: string) {
  const next = toasts.filter((toast) => toast.id !== id)
  if (next.length === toasts.length) return
  toasts = next
  emit()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useToasts = () => useSyncExternalStore(subscribe, () => toasts, () => toasts)
