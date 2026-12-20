import { LEAGUES, LEAGUE_IDS, isLeagueId } from '../../shared/leagues.ts'
import { DEFAULT_PUSH_EVENTS, isPushEventKind, type PushEventKind } from '../../shared/push.ts'
import type { LeagueId } from '../../shared/types.ts'
import { createPersistentStore } from './store.ts'

export type ThemePreference = 'system' | 'light' | 'dark'
export type GoalAlerts = 'all' | 'favorites' | 'off'

export interface Settings {
  theme: ThemePreference
  leagues: LeagueId[]
  /** Leagues the user has already seen in the settings – new ones get switched on once. */
  knownLeagues: LeagueId[]
  goalAlerts: GoalAlerts
  sound: boolean
  /** Which events trigger a push notification. */
  pushEvents: PushEventKind[]
}

const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  leagues: LEAGUES.filter((league) => league.enabledByDefault).map((league) => league.id),
  knownLeagues: [...LEAGUE_IDS],
  goalAlerts: 'all',
  sound: false,
  pushEvents: [...DEFAULT_PUSH_EVENTS],
}

/** Leagues that existed before `knownLeagues` was introduced. */
const LEGACY_LEAGUES: LeagueId[] = ['premier-league', 'laliga', 'bundesliga', 'super-league', 'serie-a', 'ligue-1']

export function sanitizeSettings(value: unknown): Settings {
  if (!value || typeof value !== 'object') return DEFAULT_SETTINGS
  const input = value as Partial<Record<keyof Settings, unknown>>
  const known = Array.isArray(input.knownLeagues) ? input.knownLeagues.filter(isLeagueId) : LEGACY_LEAGUES
  const saved = Array.isArray(input.leagues) ? input.leagues.filter(isLeagueId) : DEFAULT_SETTINGS.leagues
  // Switch on leagues added after the settings were saved (e.g. Liga Portugal).
  const leagues = LEAGUES.filter(
    (league) => saved.includes(league.id) || (league.enabledByDefault && !known.includes(league.id)),
  ).map((league) => league.id)
  return {
    theme: input.theme === 'light' || input.theme === 'dark' ? input.theme : 'system',
    leagues: leagues.length ? leagues : DEFAULT_SETTINGS.leagues,
    knownLeagues: [...LEAGUE_IDS],
    goalAlerts:
      input.goalAlerts === 'favorites' || input.goalAlerts === 'off' ? input.goalAlerts : 'all',
    sound: input.sound === true,
    pushEvents: Array.isArray(input.pushEvents)
      ? [...new Set(input.pushEvents.filter(isPushEventKind))]
      : DEFAULT_SETTINGS.pushEvents,
  }
}

export const settingsStore = createPersistentStore('wvs:settings', DEFAULT_SETTINGS, sanitizeSettings)
export const useSettings = settingsStore.useStore

export function updateSettings(patch: Partial<Settings>) {
  settingsStore.set((previous) => ({ ...previous, ...patch }))
}

export function toggleLeague(id: LeagueId) {
  settingsStore.set((previous) => {
    const enabled = previous.leagues.includes(id)
    if (enabled && previous.leagues.length === 1) return previous
    const leagues = enabled
      ? previous.leagues.filter((league) => league !== id)
      : LEAGUES.map((league) => league.id).filter((league) => league === id || previous.leagues.includes(league))
    return { ...previous, leagues }
  })
}

export function togglePushEvent(kind: PushEventKind) {
  settingsStore.set((previous) => ({
    ...previous,
    pushEvents: previous.pushEvents.includes(kind)
      ? previous.pushEvents.filter((entry) => entry !== kind)
      : [...previous.pushEvents, kind],
  }))
}

/** Applies the theme to <html> and follows the OS setting when "system". */
export function applyTheme(theme: ThemePreference) {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const dark = theme === 'dark' || (theme === 'system' && media.matches)
  document.documentElement.classList.toggle('dark', dark)
  document
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    .forEach((meta) => meta.setAttribute('content', dark ? '#0b0e14' : '#f3f5f9'))
}
