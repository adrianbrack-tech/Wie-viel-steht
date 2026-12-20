import { getLeague, isLeagueId } from '../shared/leagues.js'
import type {
  LeagueResponse,
  Match,
  MatchResponse,
  MatchesResponse,
  StandingsTable,
} from '../shared/types.js'
import { fetchMatch, fetchStage } from './livescore/client.js'
import { fail, guard, json, type CacheProfile } from './http.js'
import { groupName, toMatch, toMatchDetail, toStandings } from './livescore/normalize.js'
import type { LsStage } from './livescore/types.js'
import { byKickoff, leagueForStage, loadDayMatches } from './matches.js'
import {
  handlePushCheck,
  handlePushConfig,
  handlePushSubscribe,
  handlePushTest,
  handlePushUnsubscribe,
} from './push/handlers.js'
import {
  DEFAULT_TIME_ZONE,
  dateInTimeZone,
  daysBetween,
  isValidDate,
  isValidTimeZone,
  offsetMinutes,
} from './time.js'

// ---------------------------------------------------------------------------
// GET /api/matches?date=YYYY-MM-DD&tz=Europe/Zurich
// ---------------------------------------------------------------------------

export function handleMatches(url: URL): Promise<Response> {
  return guard(async () => {
    const timeZone = url.searchParams.get('tz') ?? DEFAULT_TIME_ZONE
    if (!isValidTimeZone(timeZone)) return fail(400, 'Ungültige Zeitzone.')
    const today = dateInTimeZone(timeZone)
    const date = url.searchParams.get('date') ?? today
    if (!isValidDate(date)) return fail(400, 'Ungültiges Datum.')

    const matches = await loadDayMatches(date, offsetMinutes(timeZone, date))

    const distance = daysBetween(today, date)
    const cache: CacheProfile =
      Math.abs(distance) <= 1 ? 'live' : distance < -1 ? 'long' : 'short'

    return json(
      { date, timeZone, matches, updatedAt: new Date().toISOString() } satisfies MatchesResponse,
      200,
      cache,
    )
  })
}

// ---------------------------------------------------------------------------
// GET /api/match?id=123
// ---------------------------------------------------------------------------

export function handleMatch(url: URL): Promise<Response> {
  return guard(async () => {
    const id = url.searchParams.get('id') ?? ''
    if (!/^\d{1,12}$/.test(id)) return fail(400, 'Ungültige Spiel-ID.')

    const { scoreboard, incidents, statistics, lineups } = await fetchMatch(id)
    if (!scoreboard) return fail(404, 'Spiel nicht gefunden.')

    const league = scoreboard.Stg?.Ccd && scoreboard.Stg.Scd
      ? leagueForStage({ Ccd: scoreboard.Stg.Ccd, Scd: scoreboard.Stg.Scd })
      : undefined
    if (!league) return fail(404, 'Dieses Spiel gehört zu keiner unterstützten Liga.')

    const detail = toMatchDetail(league.id, scoreboard, incidents, statistics, lineups)
    const cache: CacheProfile =
      detail.match.state === 'post' && Date.now() - Date.parse(detail.match.kickoff) > 6 * 3_600_000
        ? 'long'
        : 'live'
    return json({ ...detail, updatedAt: new Date().toISOString() } satisfies MatchResponse, 200, cache)
  })
}

// ---------------------------------------------------------------------------
// GET /api/league?id=premier-league
// ---------------------------------------------------------------------------

function firstKickoff(stage: LsStage): number {
  let first = Number.POSITIVE_INFINITY
  for (const event of stage.Events ?? []) first = Math.min(first, event.Esd)
  return first
}

export function handleLeague(url: URL): Promise<Response> {
  return guard(async () => {
    const id = url.searchParams.get('id')
    if (!isLeagueId(id)) return fail(400, 'Unbekannte Liga.')
    const league = getLeague(id)
    const { country, stages: slugs } = league.provider

    const [primary, ...extras] = await Promise.all(slugs.map((slug) => fetchStage(country, slug)))
    if (!primary) return fail(404, 'Für diese Liga sind gerade keine Daten verfügbar.')

    // Follow-up stages (e.g. championship / relegation group) only count when
    // they belong to the current season, i.e. start after the regular season.
    const seasonStart = firstKickoff(primary)
    const followUps = extras.filter(
      (stage): stage is LsStage =>
        stage !== null && (stage.Events ?? []).some((event) => event.Esd >= seasonStart),
    )
    const stages = [primary, ...followUps]
    const isOnlyStage = stages.length === 1

    const standings: StandingsTable[] = [...followUps, primary].flatMap((stage) =>
      toStandings(stage, groupName(stage, isOnlyStage)),
    )

    const seen = new Set<string>()
    const matches: Match[] = []
    for (const stage of stages) {
      for (const event of stage.Events ?? []) {
        if (seen.has(event.Eid)) continue
        seen.add(event.Eid)
        matches.push(toMatch(event, league.id))
      }
    }
    matches.sort(byKickoff)

    const live = matches.find((match) => match.state === 'live')
    const withRound = matches.filter((match) => match.round !== null)
    const currentRound =
      live?.round ??
      withRound.find((match) => match.state === 'pre')?.round ??
      withRound.at(-1)?.round ??
      null

    return json(
      {
        leagueId: league.id,
        standings,
        matches,
        currentRound,
        updatedAt: new Date().toISOString(),
      } satisfies LeagueResponse,
      200,
      live ? 'live' : 'short',
    )
  })
}

// ---------------------------------------------------------------------------
// Router (used by the Vite dev/preview server and any fetch-style runtime)
// ---------------------------------------------------------------------------

type Method = 'GET' | 'POST' | 'DELETE'
type Handler = (request: Request) => Promise<Response>

const withUrl = (handler: (url: URL) => Promise<Response>): Handler => (request) => handler(new URL(request.url))

const ROUTES: Record<string, Partial<Record<Method, Handler>>> = {
  '/api/matches': { GET: withUrl(handleMatches) },
  '/api/match': { GET: withUrl(handleMatch) },
  '/api/league': { GET: withUrl(handleLeague) },
  '/api/push': { GET: handlePushConfig, POST: handlePushSubscribe, DELETE: handlePushUnsubscribe },
  '/api/push/test': { POST: handlePushTest },
  '/api/push/check': { GET: handlePushCheck, POST: handlePushCheck },
}

export async function handleApiRequest(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const route = ROUTES[url.pathname.replace(/\/+$/, '')]
  if (!route) return fail(404, 'Unbekannter Endpunkt.')
  const method = (request.method === 'HEAD' ? 'GET' : request.method) as Method
  const handler = route[method]
  if (!handler) return fail(405, 'Methode nicht erlaubt.')
  return handler(request)
}
