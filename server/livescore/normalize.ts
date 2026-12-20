import type {
  FormResult,
  LeagueId,
  LineupPlayer,
  Match,
  MatchEvent,
  MatchEventKind,
  MatchPhase,
  MatchStat,
  MatchState,
  MissingPlayer,
  Position,
  Side,
  StandingRow,
  StandingsTable,
  StandingsView,
  StatFormat,
  Team,
  TeamLineup,
  Venue,
} from '../../shared/types.js'
import type {
  LsEvent,
  LsIncident,
  LsIncidentsResponse,
  LsLineupPlayer,
  LsLineupsResponse,
  LsScoreboardResponse,
  LsStage,
  LsStatisticsResponse,
  LsTeam,
  LsTeamLineup,
  LsTeamStats,
} from './types.js'

const TEAM_LOGO_BASE = 'https://storage.livescore.com/images/team/medium/'

// ---------------------------------------------------------------------------
// Basics
// ---------------------------------------------------------------------------

const toInt = (value: string | number | undefined | null): number | null => {
  if (value === undefined || value === null || value === '') return null
  const parsed = typeof value === 'number' ? value : Number.parseInt(value, 10)
  return Number.isFinite(parsed) ? parsed : null
}

/**
 * LiveScore encodes kick-off times as yyyymmddhhmmss in the time zone that
 * was requested. Converts it to an ISO UTC timestamp.
 */
export function parseKickoff(esd: number | string, offsetMinutes = 0): string {
  const raw = String(esd).padEnd(14, '0')
  const utc = Date.UTC(
    Number(raw.slice(0, 4)),
    Number(raw.slice(4, 6)) - 1,
    Number(raw.slice(6, 8)),
    Number(raw.slice(8, 10)),
    Number(raw.slice(10, 12)),
    Number(raw.slice(12, 14)),
  )
  return new Date(utc - offsetMinutes * 60_000).toISOString()
}

export function toTeam(raw: LsTeam | undefined): Team {
  if (!raw) {
    return { id: 'unknown', name: 'Unbekannt', shortName: '???', logo: null, color: null }
  }
  return {
    id: raw.ID,
    name: raw.Nm,
    shortName: raw.Abr ?? raw.Nm.slice(0, 3).toUpperCase(),
    logo: raw.Img ? `${TEAM_LOGO_BASE}${raw.Img}` : null,
    color: normalizeColor(raw.Fc ?? raw.firstColor),
  }
}

function normalizeColor(value: string | undefined): string | null {
  if (!value) return null
  const hex = value.replace('#', '').trim()
  return /^[0-9a-f]{6}$/i.test(hex) ? hex.toUpperCase() : null
}

const STATE_BY_PROGRESS: Record<number, MatchState> = {
  0: 'pre',
  1: 'live',
  2: 'post',
  3: 'cancelled',
  4: 'postponed',
  6: 'interrupted',
  8: 'abandoned',
}

export function toState(event: Pick<LsEvent, 'Epr' | 'Eps'>): MatchState {
  const known = STATE_BY_PROGRESS[event.Epr]
  if (known) return known
  const status = event.Eps?.toLowerCase() ?? ''
  if (status.includes("'")) return 'live'
  if (status.startsWith('canc')) return 'cancelled'
  if (status.startsWith('postp')) return 'postponed'
  return 'pre'
}

export function toPhase(event: Pick<LsEvent, 'Esid' | 'Eps'>): MatchPhase {
  switch (event.Esid) {
    case 2:
      return 'first-half'
    case 3:
      return 'second-half'
    case 10:
      return 'half-time'
  }
  const status = event.Eps?.toLowerCase() ?? ''
  if (status.includes('pen')) return 'penalties'
  if (status.includes("'")) {
    const minute = Number.parseInt(status, 10)
    if (minute > 90) return 'extra-time'
    return minute > 45 ? 'second-half' : 'first-half'
  }
  return 'break'
}

function countRedCards(event: LsEvent): { home: number; away: number } {
  const result = { home: 0, away: 0 }
  for (const incidents of Object.values(event['Inc-f'] ?? {})) {
    for (const incident of incidents) {
      if (incident.IT === 44 || incident.IT === 45) {
        if (incident.Nm === 1) result.home += 1
        else if (incident.Nm === 2) result.away += 1
      }
    }
  }
  return result
}

export function toMatch(event: LsEvent, leagueId: LeagueId, offsetMinutes = 0): Match {
  const state = toState(event)
  const hasScore = state === 'live' || state === 'post' || state === 'interrupted' || state === 'abandoned'
  const homeScore = hasScore ? (toInt(event.Tr1) ?? 0) : toInt(event.Tr1)
  const awayScore = hasScore ? (toInt(event.Tr2) ?? 0) : toInt(event.Tr2)
  const redCards = countRedCards(event)

  let decidedBy: Match['decidedBy'] = null
  if (state === 'post') {
    decidedBy = event.Esid === 13 ? 'penalties' : event.Esid === 11 ? 'extra-time' : 'regular'
  }

  let winner: Match['winner'] = null
  if (state === 'post') {
    if (event.Ewt === 1) winner = 'home'
    else if (event.Ewt === 2) winner = 'away'
    else if (homeScore !== null && awayScore !== null) {
      winner = homeScore > awayScore ? 'home' : homeScore < awayScore ? 'away' : 'draw'
    }
  }

  return {
    id: event.Eid,
    leagueId,
    kickoff: parseKickoff(event.Esd, offsetMinutes),
    state,
    phase: state === 'live' ? toPhase(event) : null,
    minute: state === 'live' && event.Eps.includes("'") ? event.Eps : null,
    // Only numeric rounds are reliable ("Regular Season" is used for rescheduled games).
    round: event.ErnInf && /^\d+$/.test(event.ErnInf) ? event.ErnInf : null,
    home: toTeam(event.T1[0]),
    away: toTeam(event.T2[0]),
    homeScore,
    awayScore,
    homeScoreHalfTime: toInt(event.Trh1),
    awayScoreHalfTime: toInt(event.Trh2),
    homePenalties: toInt(event.Trp1),
    awayPenalties: toInt(event.Trp2),
    homeRedCards: redCards.home,
    awayRedCards: redCards.away,
    decidedBy,
    winner,
  }
}

// ---------------------------------------------------------------------------
// Match details
// ---------------------------------------------------------------------------

const INCIDENT_KINDS: Record<number, MatchEventKind> = {
  36: 'goal',
  37: 'penalty-goal',
  38: 'penalty-miss',
  39: 'own-goal',
  43: 'yellow-card',
  44: 'second-yellow',
  45: 'red-card',
  62: 'var',
}

const GOAL_KINDS = new Set<MatchEventKind>(['goal', 'penalty-goal', 'own-goal'])
const ASSIST = 63

const REMARKS: Record<string, string> = {
  VAR: 'nach VAR-Check',
  no_goal: 'Tor aberkannt',
  goal: 'Tor gegeben',
  penalty: 'Elfmeter gegeben',
  no_penalty: 'Kein Elfmeter',
  red_card: 'Rote Karte',
  no_red_card: 'Keine Rote Karte',
  'VAR:changed_to_red': 'nach VAR-Check auf Rot korrigiert',
}

function remark(value: string | undefined): string | null {
  if (!value) return null
  return REMARKS[value] ?? value.replace(/^VAR:/, '').replaceAll('_', ' ')
}

function playerName(raw: Pick<LsIncident, 'Pn' | 'Snm' | 'Fn' | 'Ln'>): string {
  return raw.Pn ?? raw.Snm ?? ([raw.Fn, raw.Ln].filter(Boolean).join(' ') || 'Unbekannt')
}

const sideOf = (nm: number | undefined): Side => (nm === 2 ? 'away' : 'home')

interface RawEvent {
  event: MatchEvent
  playerId: string | null
  secondaryId: string | null
  order: number
}

function flattenIncidents(period: string, incidents: LsIncident[]): RawEvent[] {
  const result: RawEvent[] = []
  for (const incident of incidents) {
    const group = incident.Incs?.length ? incident.Incs : [incident]
    const main = group.find((entry) => entry.IT !== undefined && INCIDENT_KINDS[entry.IT])
    if (!main || main.IT === undefined) continue
    const kind = INCIDENT_KINDS[main.IT]
    if (!kind) continue
    const assist = GOAL_KINDS.has(kind) ? group.find((entry) => entry.IT === ASSIST) : undefined
    const score = main.Sc ?? incident.Sc
    result.push({
      event: {
        id: `${period}-${main.ID ?? 'x'}-${main.IT}-${main.Min ?? 0}-${main.Sor ?? result.length}`,
        kind,
        side: sideOf(main.Nm ?? incident.Nm),
        period: Number.parseInt(period, 10) || 1,
        minute: main.Min ?? incident.Min ?? 0,
        addedTime: main.MinEx ?? incident.MinEx ?? null,
        player: playerName(main),
        secondaryPlayer: assist ? playerName(assist) : null,
        score: GOAL_KINDS.has(kind) && score ? [score[0], score[1]] : null,
        note: remark(main.IR),
      },
      playerId: main.ID ?? null,
      secondaryId: assist?.ID ?? null,
      order: main.Sor ?? 0,
    })
  }
  return result
}

/** Substitutions come in pairs: IT 5 = player coming on, IT 4 = player going off. */
const SUB_IN = 5
const SUB_OUT = 4

function flattenSubstitutions(period: string, subs: LsIncident[]): RawEvent[] {
  const result: RawEvent[] = []
  for (const sub of subs) {
    if (sub.IT !== SUB_IN) continue
    const out = subs.find((other) => other.IT === SUB_OUT && other.ID === sub.IDo)
    result.push({
      event: {
        id: `${period}-sub-${sub.ID ?? 'x'}-${sub.Min ?? 0}`,
        kind: 'substitution',
        side: sideOf(sub.Nm),
        period: Number.parseInt(period, 10) || 1,
        minute: sub.Min ?? 0,
        addedTime: sub.MinEx ?? null,
        player: playerName(sub),
        secondaryPlayer: out ? playerName(out) : null,
        score: null,
        note: null,
      },
      playerId: sub.ID ?? null,
      secondaryId: sub.IDo ?? null,
      order: sub.Sor ?? 0,
    })
  }
  return result
}

function collectEvents(
  incidents: LsIncidentsResponse | null,
  lineups: LsLineupsResponse | null,
): RawEvent[] {
  const raw: RawEvent[] = []
  for (const [period, list] of Object.entries(incidents?.Incs ?? {})) {
    raw.push(...flattenIncidents(period, list))
  }
  for (const [period, list] of Object.entries(lineups?.Subs ?? {})) {
    raw.push(...flattenSubstitutions(period, list))
  }
  return raw.sort(
    (a, b) =>
      a.event.period - b.event.period ||
      a.event.minute - b.event.minute ||
      (a.event.addedTime ?? 0) - (b.event.addedTime ?? 0) ||
      a.order - b.order,
  )
}

/** Goals, cards and VAR decisions in chronological order (no substitutions). */
export function toEvents(incidents: LsIncidentsResponse | null): MatchEvent[] {
  return collectEvents(incidents, null).map(({ event }) => event)
}

interface StatDefinition {
  key: string
  label: string
  format: StatFormat
  /** Hide when both teams have 0. */
  optional?: boolean
  value: (stats: LsTeamStats) => number | undefined
}

const field = (name: string) => (stats: LsTeamStats) => stats[name]

const STAT_DEFINITIONS: StatDefinition[] = [
  { key: 'possession', label: 'Ballbesitz', format: 'percent', value: field('Pss') },
  { key: 'xg', label: 'Erwartete Tore (xG)', format: 'decimal', value: field('Xg') },
  {
    key: 'shots',
    label: 'Torschüsse',
    format: 'integer',
    value: (stats) =>
      stats.Shon === undefined && stats.Shof === undefined
        ? undefined
        : (stats.Shon ?? 0) + (stats.Shof ?? 0) + (stats.Shbl ?? 0),
  },
  { key: 'shotsOnTarget', label: 'Schüsse aufs Tor', format: 'integer', value: field('Shon') },
  { key: 'shotsOffTarget', label: 'Schüsse neben das Tor', format: 'integer', value: field('Shof') },
  { key: 'shotsBlocked', label: 'Geblockte Schüsse', format: 'integer', value: field('Shbl') },
  { key: 'woodwork', label: 'Aluminiumtreffer', format: 'integer', optional: true, value: field('Shwd') },
  { key: 'corners', label: 'Eckbälle', format: 'integer', value: field('Cos') },
  { key: 'offsides', label: 'Abseits', format: 'integer', value: field('Ofs') },
  { key: 'fouls', label: 'Fouls', format: 'integer', value: field('Fls') },
  { key: 'yellowCards', label: 'Gelbe Karten', format: 'integer', value: field('Ycs') },
  { key: 'secondYellow', label: 'Gelb-Rote Karten', format: 'integer', optional: true, value: field('YRcs') },
  { key: 'redCards', label: 'Rote Karten', format: 'integer', value: field('Rcs') },
  { key: 'saves', label: 'Paraden', format: 'integer', value: field('Gks') },
  { key: 'crosses', label: 'Flanken', format: 'integer', optional: true, value: field('Crs') },
  { key: 'throwIns', label: 'Einwürfe', format: 'integer', optional: true, value: field('Ths') },
  { key: 'goalKicks', label: 'Abstösse', format: 'integer', optional: true, value: field('Goa') },
]

export function toStats(response: LsStatisticsResponse | null): MatchStat[] {
  const home = response?.Stat?.find((entry) => entry.Tnb === 1)
  const away = response?.Stat?.find((entry) => entry.Tnb === 2)
  if (!home || !away) return []
  const stats: MatchStat[] = []
  for (const definition of STAT_DEFINITIONS) {
    const homeValue = definition.value(home)
    const awayValue = definition.value(away)
    if (homeValue === undefined || awayValue === undefined) continue
    if (definition.optional && homeValue === 0 && awayValue === 0) continue
    stats.push({
      key: definition.key,
      label: definition.label,
      format: definition.format,
      home: homeValue,
      away: awayValue,
    })
  }
  return stats
}

const POSITIONS: Record<number, Position> = { 1: 'G', 2: 'D', 3: 'M', 4: 'F' }

function lineupName(player: LsLineupPlayer): { name: string; shortName: string } {
  const full = [player.Fn, player.Ln].filter(Boolean).join(' ') || player.Snm || 'Unbekannt'
  const shortName = player.Snm ?? player.Ln ?? full
  return { name: full, shortName }
}

interface PlayerTally {
  goals: number
  ownGoals: number
  yellowCards: number
  redCard: boolean
  subbedIn: number | null
  subbedOut: number | null
}

function tallyByPlayer(events: RawEvent[]): Map<string, PlayerTally> {
  const tallies = new Map<string, PlayerTally>()
  const get = (id: string) => {
    let tally = tallies.get(id)
    if (!tally) {
      tally = { goals: 0, ownGoals: 0, yellowCards: 0, redCard: false, subbedIn: null, subbedOut: null }
      tallies.set(id, tally)
    }
    return tally
  }
  for (const { event, playerId, secondaryId } of events) {
    if (!playerId) continue
    const tally = get(playerId)
    switch (event.kind) {
      case 'goal':
      case 'penalty-goal':
        tally.goals += 1
        break
      case 'own-goal':
        tally.ownGoals += 1
        break
      case 'yellow-card':
        tally.yellowCards += 1
        break
      case 'second-yellow':
      case 'red-card':
        tally.redCard = true
        break
      case 'substitution':
        tally.subbedIn = event.minute
        if (secondaryId) get(secondaryId).subbedOut = event.minute
        break
    }
  }
  return tallies
}

function toLineupPlayer(raw: LsLineupPlayer, tallies: Map<string, PlayerTally>): LineupPlayer {
  const [row, col] = (raw.Fp ?? '').split(':').map((part) => Number.parseInt(part, 10))
  const tally = tallies.get(raw.Pid) ?? (raw.Aid ? tallies.get(raw.Aid) : undefined)
  const { name, shortName } = lineupName(raw)
  return {
    id: raw.Pid,
    name,
    shortName,
    number: raw.Snu ?? null,
    position: raw.Pos ? (POSITIONS[raw.Pos] ?? null) : null,
    grid: row && col ? { row, col } : null,
    rating: raw.Rating?.Rt ?? null,
    goals: tally?.goals ?? 0,
    ownGoals: tally?.ownGoals ?? 0,
    yellowCards: tally?.yellowCards ?? 0,
    redCard: tally?.redCard ?? false,
    subbedIn: tally?.subbedIn ?? null,
    subbedOut: tally?.subbedOut ?? null,
  }
}

function toTeamLineup(raw: LsTeamLineup | undefined, tallies: Map<string, PlayerTally>): TeamLineup {
  const players = raw?.Ps ?? []
  const missing: MissingPlayer[] = (raw?.IS ?? []).map((player) => ({
    id: player.Pid,
    name: lineupName(player).name,
    reason: player.Rs ?? null,
  }))
  return {
    formation: raw?.Fo?.length ? raw.Fo.join('-') : null,
    starters: players.filter((player) => player.Fp).map((player) => toLineupPlayer(player, tallies)),
    substitutes: players.filter((player) => !player.Fp).map((player) => toLineupPlayer(player, tallies)),
    missing,
  }
}

export function toLineups(
  response: LsLineupsResponse | null,
  events: RawEvent[],
): { home: TeamLineup; away: TeamLineup } | null {
  const lineups = response?.Lu
  if (!lineups?.length) return null
  const tallies = tallyByPlayer(events)
  const home = toTeamLineup(lineups.find((entry) => entry.Tnb === 1), tallies)
  const away = toTeamLineup(lineups.find((entry) => entry.Tnb === 2), tallies)
  if (!home.starters.length && !away.starters.length) return null
  return { home, away }
}

export function toVenue(scoreboard: LsScoreboardResponse): Venue | null {
  const venue = scoreboard.Venue
  if (!venue?.Vnm) return null
  return { name: venue.Vnm, city: venue.Vcy ?? null, capacity: venue.Vsp ?? null }
}

export function toMatchDetail(
  leagueId: LeagueId,
  scoreboard: LsScoreboardResponse,
  incidents: LsIncidentsResponse | null,
  statistics: LsStatisticsResponse | null,
  lineups: LsLineupsResponse | null,
) {
  const rawEvents = collectEvents(incidents, lineups)
  const match = toMatch(scoreboard, leagueId)
  // The scoreboard's summary of red cards can lag behind – trust the incidents.
  const reds = rawEvents.filter(
    ({ event }) => event.kind === 'red-card' || event.kind === 'second-yellow',
  )
  if (reds.length) {
    match.homeRedCards = reds.filter(({ event }) => event.side === 'home').length
    match.awayRedCards = reds.filter(({ event }) => event.side === 'away').length
  }
  return {
    match,
    venue: toVenue(scoreboard),
    events: rawEvents.map(({ event }) => event),
    stats: toStats(statistics),
    lineups: toLineups(lineups, rawEvents),
  }
}

// ---------------------------------------------------------------------------
// Standings
// ---------------------------------------------------------------------------

const VIEWS: Record<number, StandingsView> = { 1: 'total', 2: 'home', 3: 'away' }

const FORM: Record<number, FormResult> = { 1: 'W', 0: 'D', [-1]: 'L' }

const GROUP_NAMES: [RegExp, string][] = [
  [/championship/i, 'Meisterrunde'],
  [/relegation/i, 'Abstiegsrunde'],
]

export function groupName(stage: Pick<LsStage, 'Snm'>, isOnlyStage: boolean): string | null {
  if (isOnlyStage) return null
  for (const [pattern, name] of GROUP_NAMES) {
    if (pattern.test(stage.Snm)) return name
  }
  return 'Qualifikationsrunde'
}

export function toStandings(stage: LsStage, group: string | null): StandingsTable[] {
  const league = stage.LeagueTable?.L?.[0]
  if (!league?.Tables?.length) return []

  const formByTeam = new Map<string, FormResult[]>()
  for (const table of league['Tables-f'] ?? []) {
    for (const team of table.team ?? []) {
      const form = (team.Form ?? [])
        .map((entry) => FORM[entry.r])
        .filter((value): value is FormResult => Boolean(value))
        .toReversed()
      formByTeam.set(team.Tid, form)
    }
  }

  const tables: StandingsTable[] = []
  for (const table of league.Tables) {
    const view = VIEWS[table.LTT]
    if (!view || !table.team?.length) continue
    const rows: StandingRow[] = table.team
      .map((team) => ({
        rank: team.rnk,
        team: toTeam({ ID: team.Tid, Nm: team.Tnm, Img: team.Img }),
        played: team.pld ?? 0,
        won: team.win ?? 0,
        drawn: team.drw ?? 0,
        lost: team.lst ?? 0,
        goalsFor: team.gf ?? 0,
        goalsAgainst: team.ga ?? 0,
        goalDifference: team.gd ?? (team.gf ?? 0) - (team.ga ?? 0),
        points: team.pts ?? 0,
        form: view === 'total' ? (formByTeam.get(team.Tid) ?? []) : [],
        live: team.Ipr === 1,
      }))
      .sort((a, b) => a.rank - b.rank)
    tables.push({ view, group, rows })
  }
  return tables
}
