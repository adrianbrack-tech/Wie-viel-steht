import { useMemo } from 'react'
import type { LeagueId, Team } from '../../shared/types.ts'
import { createPersistentStore } from './store.ts'

export interface FavoriteTeam {
  id: string
  name: string
  logo: string | null
  leagueId: LeagueId
}

function sanitize(value: unknown): FavoriteTeam[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (entry): entry is FavoriteTeam =>
      Boolean(entry) && typeof entry.id === 'string' && typeof entry.name === 'string',
  )
}

export const favoritesStore = createPersistentStore<FavoriteTeam[]>('wvs:favorites', [], sanitize)
export const useFavorites = favoritesStore.useStore

export function toggleFavorite(team: Team, leagueId: LeagueId) {
  favoritesStore.set((previous) =>
    previous.some((entry) => entry.id === team.id)
      ? previous.filter((entry) => entry.id !== team.id)
      : [...previous, { id: team.id, name: team.name, logo: team.logo, leagueId }],
  )
}

export function useFavoriteIds(): Set<string> {
  const favorites = useFavorites()
  return useMemo(() => new Set(favorites.map((team) => team.id)), [favorites])
}
