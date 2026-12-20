import { createHash } from 'node:crypto'
import type { PushPreferences, PushSubscriptionData } from '../../shared/push.js'
import type { KeyValueStore } from './kv.js'

export const SUBSCRIPTIONS_KEY = 'wvs:push:subs'
/** Keeps a public endpoint from filling the database. */
export const MAX_SUBSCRIPTIONS = 5_000

export interface StoredSubscription {
  subscription: PushSubscriptionData
  preferences: PushPreferences
  createdAt: string
  updatedAt: string
}

/**
 * Only the push services of the major browsers are accepted, so the server
 * never sends requests to arbitrary URLs (SSRF).
 */
const PUSH_SERVICE_HOSTS = [
  'fcm.googleapis.com', // Chrome, Edge (Android), Opera, Samsung Internet
  'android.googleapis.com',
  'jmt17.google.com', // Chromium-based browsers without Google branding
  'push.services.mozilla.com', // Firefox
  'push.apple.com', // Safari (macOS, iOS/iPadOS ≥ 16.4 as Home Screen app)
  'notify.windows.com', // Edge (Windows)
]

const isBase64Url = (value: unknown, minLength: number, maxLength: number): value is string =>
  typeof value === 'string' &&
  value.length >= minLength &&
  value.length <= maxLength &&
  /^[\w-]+={0,2}$/.test(value)

export function isAllowedEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || endpoint.length > 1024) return false
  try {
    const url = new URL(endpoint)
    return (
      url.protocol === 'https:' &&
      PUSH_SERVICE_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))
    )
  } catch {
    return false
  }
}

/** Validates the browser's PushSubscription JSON. */
export function sanitizeSubscription(value: unknown): PushSubscriptionData | null {
  if (!value || typeof value !== 'object') return null
  const input = value as Record<string, unknown>
  const keys = input.keys as Record<string, unknown> | undefined
  if (!isAllowedEndpoint(input.endpoint) || !keys) return null
  // p256dh: uncompressed P-256 point (65 bytes ≈ 87 chars), auth: 16 bytes (≈ 22 chars).
  if (!isBase64Url(keys.p256dh, 80, 100) || !isBase64Url(keys.auth, 20, 30)) return null
  return {
    endpoint: input.endpoint,
    expirationTime: typeof input.expirationTime === 'number' ? input.expirationTime : null,
    keys: { p256dh: keys.p256dh, auth: keys.auth },
  }
}

/** Stable id for an endpoint without storing the endpoint as the key. */
export const subscriptionId = (endpoint: string) =>
  createHash('sha256').update(endpoint).digest('base64url').slice(0, 32)

export async function getSubscription(store: KeyValueStore, endpoint: string): Promise<StoredSubscription | null> {
  const raw = await store.hget(SUBSCRIPTIONS_KEY, subscriptionId(endpoint))
  return raw ? (JSON.parse(raw) as StoredSubscription) : null
}

export async function saveSubscription(
  store: KeyValueStore,
  subscription: PushSubscriptionData,
  preferences: PushPreferences,
  existing: StoredSubscription | null,
): Promise<StoredSubscription> {
  const now = new Date().toISOString()
  const entry: StoredSubscription = {
    subscription,
    preferences,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  }
  await store.hset(SUBSCRIPTIONS_KEY, subscriptionId(subscription.endpoint), JSON.stringify(entry))
  return entry
}

export async function removeSubscription(store: KeyValueStore, ...endpoints: string[]): Promise<void> {
  await store.hdel(SUBSCRIPTIONS_KEY, ...endpoints.map(subscriptionId))
}

export async function listSubscriptions(store: KeyValueStore): Promise<StoredSubscription[]> {
  const all = await store.hgetall(SUBSCRIPTIONS_KEY)
  const result: StoredSubscription[] = []
  for (const raw of Object.values(all)) {
    try {
      result.push(JSON.parse(raw) as StoredSubscription)
    } catch {
      // Corrupt entry – ignore.
    }
  }
  return result
}
