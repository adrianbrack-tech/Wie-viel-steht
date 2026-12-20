import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'
import type { LeagueId, Match } from '../../shared/types.ts'
import { api } from './api.ts'
import { todayISO, userTimeZone } from './date.ts'

const SECOND = 1_000
const MINUTE = 60 * SECOND

/** Poll fast while something is (or is about to be) live, slow otherwise. */
function pollInterval(matches: Match[] | undefined): number {
  if (!matches?.length) return 5 * MINUTE
  const now = Date.now()
  const active = matches.some(
    (match) =>
      match.state === 'live' ||
      match.state === 'interrupted' ||
      (match.state === 'pre' && Math.abs(Date.parse(match.kickoff) - now) < 15 * MINUTE),
  )
  return active ? 15 * SECOND : 2 * MINUTE
}

export const matchesQuery = (date: string) => {
  const timeZone = userTimeZone()
  return queryOptions({
    queryKey: ['matches', date, timeZone],
    queryFn: ({ signal }) => api.matches(date, timeZone, signal),
    staleTime: 10 * SECOND,
    refetchInterval: (query) =>
      date === todayISO() || Math.abs(Date.parse(date) - Date.now()) < 36 * 3_600_000
        ? pollInterval(query.state.data?.matches)
        : false,
  })
}

export const useMatches = (date: string) =>
  useQuery({ ...matchesQuery(date), placeholderData: keepPreviousData })

export const matchQuery = (id: string) =>
  queryOptions({
    queryKey: ['match', id],
    queryFn: ({ signal }) => api.match(id, signal),
    staleTime: 10 * SECOND,
    refetchInterval: (query) => {
      const match = query.state.data?.match
      return match ? pollInterval([match]) : false
    },
  })

export const useMatch = (id: string) => useQuery(matchQuery(id))

export const leagueQuery = (id: LeagueId) =>
  queryOptions({
    queryKey: ['league', id],
    queryFn: ({ signal }) => api.league(id, signal),
    staleTime: 30 * SECOND,
    refetchInterval: (query) => {
      const matches = query.state.data?.matches
      return matches?.some((match) => match.state === 'live') ? 30 * SECOND : 5 * MINUTE
    },
  })

export const useLeague = (id: LeagueId, enabled = true) => useQuery({ ...leagueQuery(id), enabled })
