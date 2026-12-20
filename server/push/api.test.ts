import { createDecipheriv, createECDH, hkdfSync, randomBytes } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PushConfigResponse, PushPayload, PushPreferences } from '../../shared/push.js'
import { handleApiRequest } from '../handlers.js'
import { MemoryStore, setStore } from './kv.js'
import { listSubscriptions } from './subscriptions.js'

/** A browser-side key pair, so the test can decrypt what the server sends (RFC 8291). */
function createDevice(endpoint: string) {
  const ecdh = createECDH('prime256v1')
  const publicKey = ecdh.generateKeys()
  const auth = randomBytes(16)
  return {
    subscription: {
      endpoint,
      expirationTime: null,
      keys: { p256dh: publicKey.toString('base64url'), auth: auth.toString('base64url') },
    },
    decrypt(body: Buffer): string {
      const salt = body.subarray(0, 16)
      const idLength = body.readUInt8(20)
      const serverKey = body.subarray(21, 21 + idLength)
      const ciphertext = body.subarray(21 + idLength)
      const secret = ecdh.computeSecret(serverKey)
      const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), publicKey, serverKey])
      const ikm = Buffer.from(hkdfSync('sha256', secret, auth, keyInfo, 32))
      const cek = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16))
      const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12))
      const decipher = createDecipheriv('aes-128-gcm', cek, nonce)
      decipher.setAuthTag(ciphertext.subarray(-16))
      const padded = Buffer.concat([decipher.update(ciphertext.subarray(0, -16)), decipher.final()])
      // Strip the padding delimiter (0x02) of the last record.
      return padded.subarray(0, padded.lastIndexOf(2)).toString('utf8')
    },
  }
}

const preferences: PushPreferences = { scope: 'all', leagues: ['super-league'], teams: [], events: ['goal'] }

const call = (method: string, path: string, body?: unknown) =>
  handleApiRequest(
    new Request(`http://localhost${path}`, {
      method,
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    }),
  )

describe('/api/push', () => {
  let store: MemoryStore
  const pushRequests: { url: string; headers: Headers; body: Buffer }[] = []

  beforeEach(() => {
    store = new MemoryStore()
    setStore(store)
    pushRequests.length = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        pushRequests.push({
          url: String(input),
          headers: new Headers(init?.headers),
          body: Buffer.from(init?.body as Uint8Array),
        })
        return new Response(null, { status: 201 })
      }),
    )
  })

  afterEach(() => {
    setStore(undefined)
    vi.unstubAllGlobals()
  })

  it('hands out a stable VAPID public key', async () => {
    const first = (await (await call('GET', '/api/push')).json()) as PushConfigResponse
    const second = (await (await call('GET', '/api/push')).json()) as PushConfigResponse
    expect(first.enabled).toBe(true)
    expect(first.publicKey).toMatch(/^[\w-]{87}$/)
    expect(second.publicKey).toBe(first.publicKey)
  })

  it('reports when push is not configured', async () => {
    setStore(null)
    expect(await (await call('GET', '/api/push')).json()).toEqual({ enabled: false, publicKey: null, lastCheck: null })
    expect((await call('POST', '/api/push', {})).status).toBe(503)
  })

  it('subscribes, updates and unsubscribes a device', async () => {
    const device = createDevice('https://jmt17.google.com/fcm/send/abc:def')
    expect((await call('POST', '/api/push', { subscription: device.subscription, preferences })).status).toBe(200)
    const updated = { ...preferences, scope: 'favorites', teams: ['2463'] }
    expect((await call('POST', '/api/push', { subscription: device.subscription, preferences: updated })).status).toBe(
      200,
    )
    const stored = await listSubscriptions(store)
    expect(stored).toHaveLength(1)
    expect(stored[0]?.preferences).toEqual(updated)

    expect((await call('DELETE', '/api/push', { endpoint: device.subscription.endpoint })).status).toBe(200)
    expect(await listSubscriptions(store)).toEqual([])
  })

  it('moves the preferences to a rotated subscription', async () => {
    const old = createDevice('https://web.push.apple.com/old-token')
    const rotated = createDevice('https://web.push.apple.com/new-token')
    await call('POST', '/api/push', { subscription: old.subscription, preferences })
    const response = await call('POST', '/api/push', {
      subscription: rotated.subscription,
      previousEndpoint: old.subscription.endpoint,
    })
    expect(response.status).toBe(200)
    const stored = await listSubscriptions(store)
    expect(stored.map((entry) => entry.subscription.endpoint)).toEqual([rotated.subscription.endpoint])
    expect(stored[0]?.preferences).toEqual(preferences)
  })

  it('rejects endpoints that are not browser push services', async () => {
    for (const endpoint of ['http://fcm.googleapis.com/x', 'https://evil.example/x', 'https://169.254.169.254/']) {
      const device = createDevice(endpoint)
      expect((await call('POST', '/api/push', { subscription: device.subscription, preferences })).status).toBe(400)
    }
    const device = createDevice('https://fcm.googleapis.com/fcm/send/x')
    expect((await call('POST', '/api/push', { subscription: device.subscription, preferences: {} })).status).toBe(400)
  })

  it('sends an encrypted test notification the device can read', async () => {
    const device = createDevice('https://updates.push.services.mozilla.com/wpush/v2/token')
    await call('POST', '/api/push', { subscription: device.subscription, preferences })
    const response = await call('POST', '/api/push/test', { endpoint: device.subscription.endpoint })
    expect(response.status).toBe(200)

    expect(pushRequests).toHaveLength(1)
    const [request] = pushRequests
    expect(request?.url).toBe(device.subscription.endpoint)
    expect(request?.headers.get('content-encoding')).toBe('aes128gcm')
    expect(request?.headers.get('authorization')).toMatch(/^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/)
    expect(request?.headers.get('ttl')).toBe('300')
    expect(request?.headers.get('urgency')).toBe('high')
    const payload = JSON.parse(device.decrypt(request!.body)) as PushPayload
    expect(payload.title).toBe('✅ Push funktioniert!')

    // Throttled: a second test right away is refused.
    expect((await call('POST', '/api/push/test', { endpoint: device.subscription.endpoint })).status).toBe(429)
  })

  it('protects the goal check with CRON_SECRET when set', async () => {
    vi.stubEnv('CRON_SECRET', 'geheim')
    try {
      expect((await call('GET', '/api/push/check')).status).toBe(401)
    } finally {
      vi.unstubAllEnvs()
    }
  })
})

describe('redisCredentials', () => {
  it('accepts the Vercel/Upstash variable names, with or without prefix', async () => {
    const { redisCredentials } = await import('./kv.js')
    expect(redisCredentials({ KV_REST_API_URL: 'https://a.upstash.io', KV_REST_API_TOKEN: 't' })).toEqual({
      url: 'https://a.upstash.io',
      token: 't',
    })
    expect(
      redisCredentials({ STORAGE_KV_REST_API_URL: 'https://b.upstash.io', STORAGE_KV_REST_API_TOKEN: 'u' }),
    ).toEqual({ url: 'https://b.upstash.io', token: 'u' })
    expect(
      redisCredentials({ UPSTASH_REDIS_REST_URL: 'https://c.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'v' }),
    ).toEqual({ url: 'https://c.upstash.io', token: 'v' })
    expect(redisCredentials({ KV_REST_API_URL: 'https://a.upstash.io' })).toBeNull()
  })
})
