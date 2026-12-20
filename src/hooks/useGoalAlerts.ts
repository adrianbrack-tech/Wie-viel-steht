import { useEffect, useRef } from 'react'
import type { Match } from '../../shared/types.ts'
import { useFavoriteIds } from '../lib/favorites.ts'
import { flashMatches } from '../lib/flash.ts'
import { pushStore } from '../lib/push.ts'
import { useSettings } from '../lib/settings.ts'
import { pushGoalToast } from '../lib/toasts.ts'

/**
 * Watches live scores between polls. When a goal falls it highlights the
 * match row, raises a toast, a haptic tick and – if the page is hidden and
 * permission was granted – a system notification.
 */
export function useGoalAlerts(matches: Match[] | undefined): void {
  const previous = useRef(new Map<string, { home: number; away: number }>())
  const settings = useSettings()
  const favoriteIds = useFavoriteIds()
  // Read the latest preferences inside the effect without re-running it.
  const preferences = useRef({ settings, favoriteIds })
  useEffect(() => {
    preferences.current = { settings, favoriteIds }
  })

  useEffect(() => {
    if (!matches) return
    const scored: { match: Match; side: 'home' | 'away' }[] = []
    for (const match of matches) {
      if (match.homeScore === null || match.awayScore === null) continue
      const before = previous.current.get(match.id)
      previous.current.set(match.id, { home: match.homeScore, away: match.awayScore })
      if (!before || match.state !== 'live') continue
      if (match.homeScore > before.home) scored.push({ match, side: 'home' })
      else if (match.awayScore > before.away) scored.push({ match, side: 'away' })
    }
    if (!scored.length) return

    flashMatches(scored.map(({ match }) => match.id))

    const { settings: current, favoriteIds: favorites } = preferences.current
    if (current.goalAlerts === 'off') return
    const relevant = scored.filter(
      ({ match }) =>
        current.goalAlerts === 'all' || favorites.has(match.home.id) || favorites.has(match.away.id),
    )
    for (const { match, side } of relevant) {
      pushGoalToast(match, side)
      notify(match, side)
    }
    if (relevant.length) {
      navigator.vibrate?.([60, 40, 60])
      if (current.sound) playGoalSound()
    }
  }, [matches])
}

function notify(match: Match, side: 'home' | 'away') {
  // With push enabled the server already sends this goal.
  if (document.visibilityState === 'visible' || pushStore.get().enabled) return
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const team = side === 'home' ? match.home.name : match.away.name
  const body = `${match.home.name} ${match.homeScore}:${match.awayScore} ${match.away.name}`
  const options: NotificationOptions = {
    body,
    tag: `${match.id}-goal`,
    icon: match[side].logo ?? '/pwa-192x192.png',
    badge: '/badge-96x96.png',
    data: { url: `/spiel/${match.id}` },
  }
  void navigator.serviceWorker?.ready
    .then((registration) => registration.showNotification(`⚽ Tor für ${team}!`, options))
    .catch(() => new Notification(`⚽ Tor für ${team}!`, options))
}

let audioContext: AudioContext | undefined

function playGoalSound() {
  try {
    audioContext ??= new AudioContext()
    const context = audioContext
    const now = context.currentTime
    for (const [index, frequency] of [784, 988, 1319].entries()) {
      const start = now + index * 0.12
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'triangle'
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.25)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(start)
      oscillator.stop(start + 0.3)
    }
  } catch {
    // Audio not available – ignore.
  }
}
