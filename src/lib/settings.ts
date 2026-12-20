import { LEAGUES, isLeagueId } from '../../shared/leagues.ts'
import type { LeagueId } from '../../shared/types.ts'
import { createPersistentStore } from './store.ts'

export type ThemePreference = 'system' | 'light' | 'dark'
export type GoalAlerts = 'all' | 'favorites' | 'off'

export interface Settings {
  theme: ThemePreference
  leagues: LeagueId[]
  goalAlerts: GoalAlerts
  sound: boolean
}

const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  leagues: LEAGUES.filter((league) => league.enabledByDefault).map((league) => league.id),
  goalAlerts: 'all',
  sound: false,
}

function sanitize(value: unknown): Settings {
  if (!value || typeof value !== 'object') return DEFAULT_SETTINGS
  const input = value as Partial<Record<keyof Settings, unknown>>
  const leagues = Array.isArray(input.leagues) ? input.leagues.filter(isLeagueId) : DEFAULT_SETTINGS.leagues
  return {
    theme: input.theme === 'light' || input.theme === 'dark' ? input.theme : 'system',
    leagues: leagues.length ? leagues : DEFAULT_SETTINGS.leagues,
    goalAlerts:
      input.goalAlerts === 'favorites' || input.goalAlerts === 'off' ? input.goalAlerts : 'all',
    sound: input.sound === true,
  }
}

export const settingsStore = createPersistentStore('wvs:settings', DEFAULT_SETTINGS, sanitize)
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

/** Applies the theme to <html> and follows the OS setting when "system". */
export function applyTheme(theme: ThemePreference) {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const dark = theme === 'dark' || (theme === 'system' && media.matches)
  document.documentElement.classList.toggle('dark', dark)
  document
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    .forEach((meta) => meta.setAttribute('content', dark ? '#0b0e14' : '#f3f5f9'))
}
