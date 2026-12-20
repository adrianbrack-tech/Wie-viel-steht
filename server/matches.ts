import { LEAGUES, type LeagueConfig } from '../shared/leagues.js'
import type { Match } from '../shared/types.js'
import { fetchDay } from './livescore/client.js'
import { toMatch } from './livescore/normalize.js'
import type { LsStage } from './livescore/types.js'

const leagueOrder = new Map(LEAGUES.map((league, index) => [league.id, index]))

export function leagueForStage(stage: Pick<LsStage, 'Ccd' | 'Scd'>): LeagueConfig | undefined {
  return LEAGUES.find(
    (league) => league.provider.country === stage.Ccd && league.provider.stages.includes(stage.Scd),
  )
}

export const byKickoff = (a: Match, b: Match) =>
  a.kickoff.localeCompare(b.kickoff) ||
  (leagueOrder.get(a.leagueId) ?? 0) - (leagueOrder.get(b.leagueId) ?? 0) ||
  a.home.name.localeCompare(b.home.name)

/** All matches of the supported leagues on `date` (YYYY-MM-DD in the given UTC offset). */
export async function loadDayMatches(
  date: string,
  offsetMinutes: number,
  options: { fresh?: boolean } = {},
): Promise<Match[]> {
  const stages = await fetchDay(date, offsetMinutes, options)
  const matches: Match[] = []
  for (const stage of stages) {
    const league = leagueForStage(stage)
    if (!league) continue
    for (const event of stage.Events ?? []) matches.push(toMatch(event, league.id, offsetMinutes))
  }
  return matches.sort(byKickoff)
}
