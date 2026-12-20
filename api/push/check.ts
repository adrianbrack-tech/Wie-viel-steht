import { handlePushCheck } from '../../server/push/handlers.js'

/**
 * GET|POST /api/push/check – detects goals, cards, kick-offs and final
 * whistles and sends push notifications. Call it every minute (see README).
 */
export function GET(request: Request): Promise<Response> {
  return handlePushCheck(request)
}

export const POST = GET
