import { handleLeague } from '../server/handlers.js'

/** GET /api/league?id=premier-league – standings and all fixtures of a league. */
export function GET(request: Request): Promise<Response> {
  return handleLeague(new URL(request.url))
}
