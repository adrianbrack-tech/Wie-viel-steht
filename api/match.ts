import { handleMatch } from '../server/handlers.js'

/** GET /api/match?id=123 – match details (events, statistics, line-ups). */
export function GET(request: Request): Promise<Response> {
  return handleMatch(new URL(request.url))
}
