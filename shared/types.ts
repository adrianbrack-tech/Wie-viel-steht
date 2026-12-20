/**
 * Domain model shared by the API (server/) and the web app (src/).
 * Everything the UI renders is expressed in these types – the upstream
 * provider format never leaks into the client.
 */

export type LeagueId =
  | 'premier-league'
  | 'laliga'
  | 'bundesliga'
  | 'super-league'
  | 'liga-portugal'
  | 'serie-a'
  | 'ligue-1'

export type MatchState =
  | 'pre'
  | 'live'
  | 'post'
  | 'postponed'
  | 'cancelled'
  | 'interrupted'
  | 'abandoned'

export type MatchPhase =
  | 'first-half'
  | 'half-time'
  | 'second-half'
  | 'break'
  | 'extra-time'
  | 'penalties'

export type Side = 'home' | 'away'

export interface Team {
  id: string
  name: string
  shortName: string
  logo: string | null
  /** Primary club colour as hex without '#', if known. */
  color: string | null
}

export interface Match {
  id: string
  leagueId: LeagueId
  /** Kick-off as ISO 8601 UTC timestamp. */
  kickoff: string
  state: MatchState
  phase: MatchPhase | null
  /** Live clock as delivered by the provider, e.g. "67'" or "45+2'". */
  minute: string | null
  round: string | null
  home: Team
  away: Team
  homeScore: number | null
  awayScore: number | null
  homeScoreHalfTime: number | null
  awayScoreHalfTime: number | null
  homePenalties: number | null
  awayPenalties: number | null
  homeRedCards: number
  awayRedCards: number
  /** How a finished match was decided. */
  decidedBy: 'regular' | 'extra-time' | 'penalties' | null
  winner: Side | 'draw' | null
}

export type MatchEventKind =
  | 'goal'
  | 'penalty-goal'
  | 'own-goal'
  | 'penalty-miss'
  | 'yellow-card'
  | 'second-yellow'
  | 'red-card'
  | 'substitution'
  | 'var'

export interface MatchEvent {
  id: string
  kind: MatchEventKind
  side: Side
  period: number
  minute: number
  addedTime: number | null
  player: string
  /** Assist for goals, outgoing player for substitutions. */
  secondaryPlayer: string | null
  /** Score after the event (goals only), [home, away]. */
  score: [number, number] | null
  note: string | null
}

export type StatFormat = 'integer' | 'percent' | 'decimal'

export interface MatchStat {
  key: string
  label: string
  home: number
  away: number
  format: StatFormat
}

export type Position = 'G' | 'D' | 'M' | 'F'

export interface LineupPlayer {
  id: string
  name: string
  shortName: string
  number: number | null
  position: Position | null
  /** Row (1 = goalkeeper) and column on the pitch, starters only. */
  grid: { row: number; col: number } | null
  rating: number | null
  goals: number
  ownGoals: number
  yellowCards: number
  redCard: boolean
  subbedIn: number | null
  subbedOut: number | null
}

export interface MissingPlayer {
  id: string
  name: string
  reason: string | null
}

export interface TeamLineup {
  formation: string | null
  starters: LineupPlayer[]
  substitutes: LineupPlayer[]
  missing: MissingPlayer[]
}

export interface Venue {
  name: string
  city: string | null
  capacity: number | null
}

export interface MatchDetail {
  match: Match
  venue: Venue | null
  events: MatchEvent[]
  stats: MatchStat[]
  lineups: { home: TeamLineup; away: TeamLineup } | null
}

export type FormResult = 'W' | 'D' | 'L'

export interface StandingRow {
  rank: number
  team: Team
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  goalDifference: number
  points: number
  /** Most recent result last. */
  form: FormResult[]
  /** Team is playing right now – the table is live. */
  live: boolean
}

export type StandingsView = 'total' | 'home' | 'away'

export interface StandingsTable {
  view: StandingsView
  /** Group name if a league is split (e.g. Championship/Relegation round). */
  group: string | null
  rows: StandingRow[]
}

export interface LeagueOverview {
  leagueId: LeagueId
  standings: StandingsTable[]
  matches: Match[]
  currentRound: string | null
}

export interface MatchesResponse {
  date: string
  timeZone: string
  matches: Match[]
  updatedAt: string
}

export interface MatchResponse extends MatchDetail {
  updatedAt: string
}

export interface LeagueResponse extends LeagueOverview {
  updatedAt: string
}

export interface ApiError {
  error: string
}
