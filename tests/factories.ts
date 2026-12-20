import type { Match, Team } from '../shared/types.js'

export const team = (id: string, name: string): Team => ({
  id,
  name,
  shortName: name.slice(0, 3).toUpperCase(),
  logo: `https://storage.livescore.com/images/team/medium/${id}.png`,
  color: null,
})

export const BASEL = team('2463', 'FC Basel')
export const ZURICH = team('2470', 'FC Zürich')

/** A Super League match FC Basel – FC Zürich; override whatever the test needs. */
export function makeMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: '1001',
    leagueId: 'super-league',
    kickoff: '2026-12-20T15:30:00.000Z',
    state: 'live',
    phase: 'first-half',
    minute: "23'",
    round: '18',
    home: BASEL,
    away: ZURICH,
    homeScore: 0,
    awayScore: 0,
    homeScoreHalfTime: null,
    awayScoreHalfTime: null,
    homePenalties: null,
    awayPenalties: null,
    homeRedCards: 0,
    awayRedCards: 0,
    decidedBy: null,
    winner: null,
    ...overrides,
  }
}
