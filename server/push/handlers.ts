import { timingSafeEqual } from 'node:crypto'
import { waitUntil } from '@vercel/functions'
import {
  sanitizePreferences,
  type PushConfigResponse,
  type PushSubscribeRequest,
} from '../../shared/push.js'
import { fail, json } from '../http.js'
import { lastCheck, runCheck } from './check.js'
import { getStore, type KeyValueStore } from './kv.js'
import { testDelivery } from './messages.js'
import { getVapidConfig, sendPush } from './sender.js'
import {
  MAX_SUBSCRIPTIONS,
  SUBSCRIPTIONS_KEY,
  getSubscription,
  isAllowedEndpoint,
  removeSubscription,
  sanitizeSubscription,
  saveSubscription,
  subscriptionId,
} from './subscriptions.js'

const MAX_BODY_BYTES = 8 * 1024
/** A second pass inside the same invocation halves the delay between goal and notification. */
const SECOND_PASS_MS = 30_000

const NOT_CONFIGURED = 'Push ist auf diesem Server noch nicht eingerichtet.'

async function withStore(handler: (store: KeyValueStore) => Promise<Response>): Promise<Response> {
  const store = getStore()
  if (!store) return fail(503, NOT_CONFIGURED)
  try {
    return await handler(store)
  } catch (error) {
    console.error('[push]', error)
    return fail(503, 'Push ist gerade nicht verfügbar. Bitte später nochmals versuchen.')
  }
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const text = await request.text()
  if (!text || text.length > MAX_BODY_BYTES) return null
  try {
    const value: unknown = JSON.parse(text)
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// GET /api/push – public key and status
// ---------------------------------------------------------------------------

export async function handlePushConfig(): Promise<Response> {
  const store = getStore()
  if (!store) return json({ enabled: false, publicKey: null, lastCheck: null } satisfies PushConfigResponse)
  return withStore(async () => {
    const [vapid, checkedAt] = await Promise.all([getVapidConfig(store), lastCheck(store)])
    return json({ enabled: true, publicKey: vapid.publicKey, lastCheck: checkedAt } satisfies PushConfigResponse)
  })
}

// ---------------------------------------------------------------------------
// POST /api/push – subscribe or update preferences
// ---------------------------------------------------------------------------

export function handlePushSubscribe(request: Request): Promise<Response> {
  return withStore(async (store) => {
    const body = (await readJson(request)) as Partial<Record<keyof PushSubscribeRequest, unknown>> | null
    const subscription = sanitizeSubscription(body?.subscription)
    if (!body || !subscription) return fail(400, 'Ungültiges Push-Abo.')

    const previousEndpoint = isAllowedEndpoint(body.previousEndpoint) ? body.previousEndpoint : null
    const existing = await getSubscription(store, subscription.endpoint)
    const previous =
      previousEndpoint && previousEndpoint !== subscription.endpoint
        ? await getSubscription(store, previousEndpoint)
        : null

    const preferences =
      body.preferences === undefined
        ? (existing ?? previous)?.preferences
        : sanitizePreferences(body.preferences)
    if (!preferences) return fail(400, 'Ungültige Einstellungen.')

    if (!existing && !previous && (await store.hlen(SUBSCRIPTIONS_KEY)) >= MAX_SUBSCRIPTIONS) {
      return fail(507, 'Es sind zu viele Geräte angemeldet.')
    }
    await saveSubscription(store, subscription, preferences, existing ?? previous)
    if (previous && previousEndpoint) await removeSubscription(store, previousEndpoint)
    return json({ ok: true })
  })
}

// ---------------------------------------------------------------------------
// DELETE /api/push – unsubscribe
// ---------------------------------------------------------------------------

export function handlePushUnsubscribe(request: Request): Promise<Response> {
  return withStore(async (store) => {
    const body = await readJson(request)
    if (!isAllowedEndpoint(body?.endpoint)) return fail(400, 'Ungültiges Push-Abo.')
    await removeSubscription(store, body.endpoint)
    return json({ ok: true })
  })
}

// ---------------------------------------------------------------------------
// POST /api/push/test – sends a test notification to one device
// ---------------------------------------------------------------------------

export function handlePushTest(request: Request): Promise<Response> {
  return withStore(async (store) => {
    const body = await readJson(request)
    if (!isAllowedEndpoint(body?.endpoint)) return fail(400, 'Ungültiges Push-Abo.')
    const entry = await getSubscription(store, body.endpoint)
    if (!entry) return fail(404, 'Dieses Gerät ist nicht angemeldet.')
    const throttle = `wvs:push:test:${subscriptionId(body.endpoint)}`
    if (!(await store.set(throttle, '1', { ex: 10, nx: true }))) {
      return fail(429, 'Bitte einen Moment warten.')
    }
    const outcome = await sendPush(entry.subscription, testDelivery(), await getVapidConfig(store))
    if (outcome === 'gone') {
      await removeSubscription(store, body.endpoint)
      return fail(410, 'Das Push-Abo ist abgelaufen. Bitte Push neu aktivieren.')
    }
    if (outcome === 'failed') return fail(502, 'Der Push-Dienst hat die Mitteilung abgelehnt.')
    return json({ ok: true })
  })
}

// ---------------------------------------------------------------------------
// GET|POST /api/push/check – goal check, called every minute by a scheduler
// ---------------------------------------------------------------------------

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return true
  const url = new URL(request.url)
  const provided =
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? url.searchParams.get('secret') ?? ''
  const a = Buffer.from(provided)
  const b = Buffer.from(secret)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function handlePushCheck(request: Request): Promise<Response> {
  return withStore(async (store) => {
    if (!authorized(request)) return fail(401, 'Nicht berechtigt.')
    const result = await runCheck({ store })
    const single = new URL(request.url).searchParams.has('single')
    if (result.status !== 'idle' && !single) {
      // Respond right away (cron services time out after ~30 s), then look again.
      waitUntil(
        new Promise((resolve) => setTimeout(resolve, SECOND_PASS_MS))
          .then(() => runCheck({ store }))
          .catch((error: unknown) => console.error('[push] second pass failed', error)),
      )
    }
    return json(result)
  })
}
