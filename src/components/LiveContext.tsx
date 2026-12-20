import { useMemo, type ReactNode } from 'react'
import { useGoalAlerts } from '../hooks/useGoalAlerts.ts'
import { useNow } from '../hooks/useNow.ts'
import { todayISO } from '../lib/date.ts'
import { LiveContext } from '../lib/live.ts'
import { useMatches } from '../lib/queries.ts'
import { useSettings } from '../lib/settings.ts'

/**
 * Keeps today's scores polling app-wide, so goal alerts and the live badge
 * work on every screen.
 */
export function LiveProvider({ children }: { children: ReactNode }) {
  const today = todayISO(useNow(60_000))
  const { data } = useMatches(today)
  const { leagues } = useSettings()
  const matches = useMemo(
    () => (data?.date === today ? data.matches.filter((match) => leagues.includes(match.leagueId)) : undefined),
    [data, today, leagues],
  )
  useGoalAlerts(matches)
  const liveCount = matches?.filter((match) => match.state === 'live').length ?? 0
  return <LiveContext value={{ today, liveCount }}>{children}</LiveContext>
}
