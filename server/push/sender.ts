import { generateRequestDetails, generateVAPIDKeys } from 'web-push'
import type { PushSubscriptionData } from '../../shared/push.js'
import type { KeyValueStore } from './kv.js'
import type { Delivery } from './messages.js'

export interface VapidConfig {
  publicKey: string
  privateKey: string
  /** https: URL or mailto: address identifying the sender. */
  subject: string
}

const VAPID_KEY = 'wvs:push:vapid'

function vapidSubject(): string {
  const env = process.env
  if (env.VAPID_SUBJECT) return env.VAPID_SUBJECT
  const host = env.VERCEL_PROJECT_PRODUCTION_URL ?? 'wie-viel-steht.vercel.app'
  return `https://${host}`
}

/**
 * VAPID keys from the environment, or – so no manual setup is needed – a key
 * pair generated once and kept in the store. Changing the keys invalidates all
 * existing subscriptions, so they are never rotated automatically.
 */
export async function getVapidConfig(store: KeyValueStore): Promise<VapidConfig> {
  const env = process.env
  if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
    return { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: vapidSubject() }
  }
  let raw = await store.get(VAPID_KEY)
  if (!raw) {
    // Concurrent first calls: only one key pair wins (NX), everyone reads it back.
    await store.set(VAPID_KEY, JSON.stringify(generateVAPIDKeys()), { nx: true })
    raw = await store.get(VAPID_KEY)
  }
  if (!raw) throw new Error('VAPID keys could not be stored.')
  const keys = JSON.parse(raw) as { publicKey: string; privateKey: string }
  return { ...keys, subject: vapidSubject() }
}

export type SendOutcome = 'sent' | 'gone' | 'failed'

/**
 * Encrypts and sends one message (RFC 8291/8292). Uses fetch instead of the
 * library's https client so timeouts and runtimes behave like the rest of the API.
 */
export async function sendPush(
  subscription: PushSubscriptionData,
  delivery: Delivery,
  vapid: VapidConfig,
): Promise<SendOutcome> {
  try {
    const request = generateRequestDetails(
      { endpoint: subscription.endpoint, keys: subscription.keys },
      JSON.stringify(delivery.payload),
      {
        vapidDetails: vapid,
        TTL: delivery.ttl,
        urgency: delivery.urgency,
        topic: delivery.topic,
        contentEncoding: 'aes128gcm',
      },
    )
    const headers = new Headers()
    for (const [name, value] of Object.entries(request.headers)) {
      if (name.toLowerCase() !== 'content-length') headers.set(name, String(value))
    }
    const response = await fetch(request.endpoint, {
      method: request.method,
      headers,
      body: request.body ? new Uint8Array(request.body) : null,
      signal: AbortSignal.timeout(8_000),
    })
    // 404/410: the user unsubscribed or the browser dropped the subscription.
    if (response.status === 404 || response.status === 410) return 'gone'
    if (!response.ok) {
      console.warn('[push] push service responded', response.status, await response.text().catch(() => ''))
      return 'failed'
    }
    return 'sent'
  } catch (error) {
    console.warn('[push] send failed', error)
    return 'failed'
  }
}
