import { handlePushConfig, handlePushSubscribe, handlePushUnsubscribe } from '../../server/push/handlers.js'

/** GET /api/push – public VAPID key and status. */
export function GET(): Promise<Response> {
  return handlePushConfig()
}

/** POST /api/push – subscribe this device or update its preferences. */
export function POST(request: Request): Promise<Response> {
  return handlePushSubscribe(request)
}

/** DELETE /api/push – unsubscribe this device. */
export function DELETE(request: Request): Promise<Response> {
  return handlePushUnsubscribe(request)
}
