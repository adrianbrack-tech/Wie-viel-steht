import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LeagueResponse, MatchResponse, MatchesResponse } from '../shared/types.js'
import day from '../tests/fixtures/day-20261219.json' with { type: 'json' }
import incidents from '../tests/fixtures/match-1793725-incidents.json' with { type: 'json' }
import lineups from '../tests/fixtures/match-1793725-lineups.json' with { type: 'json' }
import scoreboard from '../tests/fixtures/match-1793725-scoreboard.json' with { type: 'json' }
import statistics from '../tests/fixtures/match-1793725-statistics.json' with { type: 'json' }
import stage from '../tests/fixtures/stage-super-league.json' with { type: 'json' }
import { clearCache } from './cache.js'
import { handleApiRequest } from './handlers.js'

const routes: [RegExp, unknown][] = [
  [/\/date\/soccer\/20261219\/1\?/, day],
  [/\/stage\/soccer\/switzerland\/super-league\//, stage],
  [/\/scoreboard\/soccer\/1793725/, scoreboard],
  [/\/incidents\/soccer\/1793725/, incidents],
  [/\/statistics\/soccer\/1793725/, statistics],
  [/\/lineups\/soccer\/1793725/, lineups],
]

const fetchMock = vi.fn(async (input: string | URL | Request) => {
  const url = String(input instanceof Request ? input.url : input)
  const match = routes.find(([pattern]) => pattern.test(url))
  return match
    ? new Response(JSON.stringify(match[1]), { status: 200 })
    : new Response('{"error":"not found"}', { status: 404 })
})

const get = (path: string) => handleApiRequest(new Request(`http://localhost${path}`))

beforeEach(() => {
  clearCache()
  fetchMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('GET /api/matches', () => {
  it('returns only matches of supported leagues, sorted by kick-off', async () => {
    const response = await get('/api/matches?date=2026-12-19&tz=Europe/Zurich')
    expect(response.status).toBe(200)
    const body = (await response.json()) as MatchesResponse
    expect(body.date).toBe('2026-12-19')
    expect(new Set(body.matches.map((match) => match.leagueId))).toEqual(
      new Set(['premier-league', 'super-league']),
    )
    // Greek "super-league" and the English "premier-league-2" must be ignored.
    expect(body.matches).toHaveLength(8)
    const kickoffs = body.matches.map((match) => match.kickoff)
    expect(kickoffs).toEqual([...kickoffs].sort())
    expect(response.headers.get('cdn-cache-control')).toContain('max-age')
  })

  it('validates its parameters', async () => {
    expect((await get('/api/matches?date=2026-13-40')).status).toBe(400)
    expect((await get('/api/matches?tz=Mars/Olympus')).status).toBe(400)
  })

  it('reports upstream failures as 502', async () => {
    fetchMock.mockResolvedValueOnce(new Response('boom', { status: 503 }))
    const response = await get('/api/matches?date=2026-12-19&tz=Europe/Zurich')
    expect(response.status).toBe(502)
    expect(response.headers.get('cache-control')).toBe('no-store')
  })
})

describe('GET /api/match', () => {
  it('combines scoreboard, incidents, statistics and line-ups', async () => {
    const response = await get('/api/match?id=1793725')
    expect(response.status).toBe(200)
    const body = (await response.json()) as MatchResponse
    expect(body.match.leagueId).toBe('premier-league')
    expect(body.events.length).toBeGreaterThan(10)
    expect(body.stats.length).toBeGreaterThan(5)
    expect(body.lineups?.home.starters).toHaveLength(11)
  })

  it('rejects invalid ids and unknown matches', async () => {
    expect((await get('/api/match?id=abc')).status).toBe(400)
    expect((await get('/api/match?id=42')).status).toBe(404)
  })
})

describe('GET /api/league', () => {
  it('returns standings and fixtures and ignores stages of past seasons', async () => {
    const response = await get('/api/league?id=super-league')
    expect(response.status).toBe(200)
    const body = (await response.json()) as LeagueResponse
    expect(body.standings.map((table) => [table.view, table.group])).toEqual([
      ['total', null],
      ['home', null],
      ['away', null],
    ])
    expect(body.matches.length).toBeGreaterThan(0)
    expect(body.currentRound).toMatch(/^\d+$/)
  })

  it('rejects unknown leagues', async () => {
    expect((await get('/api/league?id=kreisliga')).status).toBe(400)
  })

  it('answers unknown endpoints with 404', async () => {
    expect((await get('/api/nope')).status).toBe(404)
  })
})
