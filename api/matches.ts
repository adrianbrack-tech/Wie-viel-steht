import { handleMatches } from '../server/handlers.js'

/** GET /api/matches?date=YYYY-MM-DD&tz=Europe/Zurich – all matches of a day. */
export function GET(request: Request): Promise<Response> {
  return handleMatches(new URL(request.url))
}
