import type {
  ApiError,
  LeagueId,
  LeagueResponse,
  MatchResponse,
  MatchesResponse,
} from '../../shared/types.ts'

export class ApiRequestError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
  }
}

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, { signal, headers: { accept: 'application/json' } })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiRequestError('Keine Verbindung. Bitte Internetverbindung prüfen.', 0)
  }
  if (!response.ok) {
    let message = 'Die Daten konnten nicht geladen werden.'
    try {
      message = ((await response.json()) as ApiError).error || message
    } catch {
      // keep default message
    }
    throw new ApiRequestError(message, response.status)
  }
  return (await response.json()) as T
}

export const api = {
  matches: (date: string, timeZone: string, signal?: AbortSignal) =>
    request<MatchesResponse>(
      `/api/matches?date=${encodeURIComponent(date)}&tz=${encodeURIComponent(timeZone)}`,
      signal,
    ),
  match: (id: string, signal?: AbortSignal) =>
    request<MatchResponse>(`/api/match?id=${encodeURIComponent(id)}`, signal),
  league: (id: LeagueId, signal?: AbortSignal) =>
    request<LeagueResponse>(`/api/league?id=${encodeURIComponent(id)}`, signal),
}
