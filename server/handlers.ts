import { LEAGUES, getLeague, isLeagueId, type LeagueConfig } from '../shared/leagues.js'
import type {
  ApiError,
  LeagueResponse,
  Match,
  MatchResponse,
  MatchesResponse,
  StandingsTable,
} from '../shared/types.js'
import { UpstreamError, fetchDay, fetchMatch, fetchStage } from './livescore/client.js'
import { groupName, toMatch, toMatchDetail, toStandings } from './livescore/normalize.js'
import type { LsStage } from './livescore/types.js'
import {
  DEFAULT_TIME_ZONE,
  dateInTimeZone,
  daysBetween,
  isValidDate,
  isValidTimeZone,
  offsetMinutes,
} from './time.js'

/** How long CDNs may serve a response before asking us again. */
type CacheProfile = 'live' | 'short' | 'long' | 'none'

const CDN_CACHE: Record<CacheProfile, string> = {
  live: 'public, max-age=10, stale-while-revalidate=30',
  short: 'public, max-age=60, stale-while-revalidate=120',
  long: 'public, max-age=600, stale-while-revalidate=3600',
  none: 'no-store',
}

function json(body: unknown, status = 200, cache: CacheProfile = 'none'): Response {
  const headers = new Headers({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': cache === 'none' ? 'no-store' : 'public, max-age=0, must-revalidate',
    'x-content-type-options': 'nosniff',
  })
  if (cache !== 'none') {
    headers.set('cdn-cache-control', CDN_CACHE[cache])
    headers.set('vercel-cdn-cache-control', CDN_CACHE[cache])
  }
  return new Response(JSON.stringify(body), { status, headers })
}

const fail = (status: number, error: string) => json({ error } satisfies ApiError, status)

async function guard(handler: () => Promise<Response>): Promise<Response> {
  try {
    return await handler()
  } catch (error) {
    console.error('[api]', error)
    if (error instanceof UpstreamError || (error instanceof Error && error.name === 'TimeoutError')) {
      return fail(502, 'Die Datenquelle ist gerade nicht erreichbar. Bitte gleich nochmals versuchen.')
    }
    return fail(500, 'Unerwarteter Fehler.')
  }
}

const leagueOrder = new Map(LEAGUES.map((league, index) => [league.id, index]))

function leagueForStage(stage: Pick<LsStage, 'Ccd' | 'Scd'>): LeagueConfig | undefined {
  return LEAGUES.find(
    (league) => league.provider.country === stage.Ccd && league.provider.stages.includes(stage.Scd),
  )
}

const byKickoff = (a: Match, b: Match) =>
  a.kickoff.localeCompare(b.kickoff) ||
  (leagueOrder.get(a.leagueId) ?? 0) - (leagueOrder.get(b.leagueId) ?? 0) ||
  a.home.name.localeCompare(b.home.name)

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

    const offset = offsetMinutes(timeZone, date)
    const stages = await fetchDay(date, offset)
    const matches: Match[] = []
    for (const stage of stages) {
      const league = leagueForStage(stage)
      if (!league) continue
      for (const event of stage.Events ?? []) matches.push(toMatch(event, league.id, offset))
    }
    matches.sort(byKickoff)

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

const ROUTES: Record<string, (url: URL) => Promise<Response>> = {
  '/api/matches': handleMatches,
  '/api/match': handleMatch,
  '/api/league': handleLeague,
}

export async function handleApiRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return fail(405, 'Methode nicht erlaubt.')
  const url = new URL(request.url)
  const handler = ROUTES[url.pathname.replace(/\/+$/, '')]
  if (!handler) return fail(404, 'Unbekannter Endpunkt.')
  return handler(url)
}
