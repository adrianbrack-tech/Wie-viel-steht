import { cached } from '../cache.js'
import type {
  LsIncidentsResponse,
  LsLineupsResponse,
  LsScoreboardResponse,
  LsStage,
  LsStagesResponse,
  LsStatisticsResponse,
} from './types.js'

const BASE_URL = 'https://prod-cdn-public-api.livescore.com/v1/api/app'
/** German team names ("Bayern München", "FC Zürich") and injury reasons. */
const LOCALE = 'de'
const TIMEOUT_MS = 8_000

export class UpstreamError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'UpstreamError'
    this.status = status
  }
}

/** Returns `null` for 404/410 (unknown stage or match), throws otherwise. */
async function fetchJson<T>(path: string): Promise<T | null> {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (response.status === 404 || response.status === 410) return null
  if (!response.ok) {
    throw new UpstreamError(`Upstream responded with ${response.status} for ${path}`, response.status)
  }
  return (await response.json()) as T
}

/** LiveScore expects the UTC offset in hours, fractions allowed (e.g. 5.5). */
const formatOffset = (offsetMinutes: number) => String(Math.round((offsetMinutes / 60) * 100) / 100)

/**
 * `fresh` skips the stale fallback: the goal check must never compare against
 * an outdated score (that would look like a goal ruled out).
 */
export function fetchDay(date: string, offsetMinutes: number, { fresh = false } = {}): Promise<LsStage[]> {
  const day = date.replaceAll('-', '')
  const offset = formatOffset(offsetMinutes)
  const options = fresh ? { ttlMs: 5_000, staleMs: 0 } : { ttlMs: 10_000 }
  return cached(`day:${day}:${offset}:${fresh ? 'fresh' : 'cdn'}`, options, async () => {
    const data = await fetchJson<LsStagesResponse>(`/date/soccer/${day}/${offset}?MD=1&locale=${LOCALE}`)
    return data?.Stages ?? []
  })
}

export function fetchStage(country: string, stage: string): Promise<LsStage | null> {
  return cached(`stage:${country}:${stage}`, { ttlMs: 30_000 }, async () => {
    const data = await fetchJson<LsStagesResponse>(`/stage/soccer/${country}/${stage}/0?MD=1&locale=${LOCALE}`)
    return data?.Stages?.[0] ?? null
  })
}

export interface MatchPayload {
  scoreboard: LsScoreboardResponse | null
  incidents: LsIncidentsResponse | null
  statistics: LsStatisticsResponse | null
  lineups: LsLineupsResponse | null
}

/** Goals and cards of a match, used to name the scorer in push notifications. */
export function fetchIncidents(id: string): Promise<LsIncidentsResponse | null> {
  return cached(`incidents:${id}`, { ttlMs: 5_000, staleMs: 0 }, () =>
    fetchJson<LsIncidentsResponse>(`/incidents/soccer/${id}?locale=${LOCALE}`),
  )
}

export function fetchMatch(id: string): Promise<MatchPayload> {
  return cached(`match:${id}`, { ttlMs: 10_000 }, async () => {
    const optional = <T>(promise: Promise<T | null>) => promise.catch(() => null)
    const [scoreboard, incidents, statistics, lineups] = await Promise.all([
      fetchJson<LsScoreboardResponse>(`/scoreboard/soccer/${id}?locale=${LOCALE}`),
      optional(fetchJson<LsIncidentsResponse>(`/incidents/soccer/${id}?locale=${LOCALE}`)),
      optional(fetchJson<LsStatisticsResponse>(`/statistics/soccer/${id}?locale=${LOCALE}`)),
      optional(fetchJson<LsLineupsResponse>(`/lineups/soccer/${id}?locale=${LOCALE}`)),
    ])
    return { scoreboard, incidents, statistics, lineups }
  })
}
