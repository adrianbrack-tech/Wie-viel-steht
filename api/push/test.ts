import { handlePushTest } from '../../server/push/handlers.js'

/** POST /api/push/test – sends a test notification to the given device. */
export function POST(request: Request): Promise<Response> {
  return handlePushTest(request)
}
