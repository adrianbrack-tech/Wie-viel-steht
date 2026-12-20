/**
 * Minimal key-value store for push subscriptions and the goal-check state.
 *
 * Production: Upstash Redis over its REST API (Vercel Marketplace → Upstash
 * for Redis injects KV_REST_API_URL / KV_REST_API_TOKEN, a direct Upstash
 * setup uses UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN).
 * Local development and tests: an in-memory store.
 */

export interface SetOptions {
  /** Expiry in seconds. */
  ex?: number
  /** Only set when the key does not exist yet. */
  nx?: boolean
}

export interface KeyValueStore {
  readonly kind: 'redis' | 'memory'
  get(key: string): Promise<string | null>
  /** Resolves to false when `nx` prevented the write. */
  set(key: string, value: string, options?: SetOptions): Promise<boolean>
  hget(key: string, field: string): Promise<string | null>
  hset(key: string, field: string, value: string): Promise<void>
  hdel(key: string, ...fields: string[]): Promise<void>
  hgetall(key: string): Promise<Record<string, string>>
  hlen(key: string): Promise<number>
}

// ---------------------------------------------------------------------------
// Upstash Redis (REST)
// ---------------------------------------------------------------------------

type RedisValue = string | number | null | RedisValue[]

export class RedisRestStore implements KeyValueStore {
  readonly kind = 'redis'
  readonly #url: string
  readonly #token: string

  constructor(url: string, token: string) {
    this.#url = url.replace(/\/+$/, '')
    this.#token = token
  }

  async #command(...args: (string | number)[]): Promise<RedisValue> {
    const response = await fetch(this.#url, {
      method: 'POST',
      headers: { authorization: `Bearer ${this.#token}`, 'content-type': 'application/json' },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(5_000),
    })
    const data = (await response.json().catch(() => ({}))) as { result?: RedisValue; error?: string }
    if (!response.ok || data.error) {
      throw new Error(`Redis ${String(args[0])} failed: ${data.error ?? response.status}`)
    }
    return data.result ?? null
  }

  async get(key: string) {
    const value = await this.#command('GET', key)
    return typeof value === 'string' ? value : null
  }

  async set(key: string, value: string, { ex, nx }: SetOptions = {}) {
    const args: (string | number)[] = ['SET', key, value]
    if (ex) args.push('EX', ex)
    if (nx) args.push('NX')
    return (await this.#command(...args)) === 'OK'
  }

  async hget(key: string, field: string) {
    const value = await this.#command('HGET', key, field)
    return typeof value === 'string' ? value : null
  }

  async hset(key: string, field: string, value: string) {
    await this.#command('HSET', key, field, value)
  }

  async hdel(key: string, ...fields: string[]) {
    if (fields.length) await this.#command('HDEL', key, ...fields)
  }

  async hgetall(key: string) {
    const flat = await this.#command('HGETALL', key)
    const result: Record<string, string> = {}
    if (Array.isArray(flat)) {
      for (let index = 0; index + 1 < flat.length; index += 2) {
        result[String(flat[index])] = String(flat[index + 1])
      }
    }
    return result
  }

  async hlen(key: string) {
    return Number(await this.#command('HLEN', key)) || 0
  }
}

// ---------------------------------------------------------------------------
// In-memory (development, tests)
// ---------------------------------------------------------------------------

export class MemoryStore implements KeyValueStore {
  readonly kind = 'memory'
  readonly #strings = new Map<string, { value: string; expiresAt: number }>()
  readonly #hashes = new Map<string, Map<string, string>>()

  async get(key: string) {
    const entry = this.#strings.get(key)
    if (!entry) return null
    if (entry.expiresAt <= Date.now()) {
      this.#strings.delete(key)
      return null
    }
    return entry.value
  }

  async set(key: string, value: string, { ex, nx }: SetOptions = {}) {
    if (nx && (await this.get(key)) !== null) return false
    this.#strings.set(key, { value, expiresAt: ex ? Date.now() + ex * 1000 : Number.POSITIVE_INFINITY })
    return true
  }

  async hget(key: string, field: string) {
    return this.#hashes.get(key)?.get(field) ?? null
  }

  async hset(key: string, field: string, value: string) {
    let hash = this.#hashes.get(key)
    if (!hash) this.#hashes.set(key, (hash = new Map()))
    hash.set(field, value)
  }

  async hdel(key: string, ...fields: string[]) {
    const hash = this.#hashes.get(key)
    for (const field of fields) hash?.delete(field)
  }

  async hgetall(key: string) {
    return Object.fromEntries(this.#hashes.get(key) ?? [])
  }

  async hlen(key: string) {
    return this.#hashes.get(key)?.size ?? 0
  }
}

// ---------------------------------------------------------------------------

let instance: KeyValueStore | null | undefined

/**
 * The configured store, or null when push is not set up on this deployment
 * (on Vercel an in-memory store would lose subscriptions between instances).
 */
export function getStore(): KeyValueStore | null {
  if (instance !== undefined) return instance
  const env = process.env
  const credentials = redisCredentials(env)
  if (credentials) instance = new RedisRestStore(credentials.url, credentials.token)
  else if (!env.VERCEL) instance = new MemoryStore()
  else instance = null
  return instance
}

/**
 * Finds the REST credentials, also when the Vercel integration was connected
 * with a custom prefix (e.g. STORAGE_KV_REST_API_URL).
 */
export function redisCredentials(env: NodeJS.ProcessEnv): { url: string; token: string } | null {
  for (const [urlSuffix, tokenSuffix] of [
    ['KV_REST_API_URL', 'KV_REST_API_TOKEN'],
    ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
  ] as const) {
    const names = Object.keys(env).filter((name) => name.endsWith(urlSuffix)).sort((a, b) => a.length - b.length)
    for (const name of names) {
      const url = env[name]
      const token = env[name.slice(0, -urlSuffix.length) + tokenSuffix]
      if (url && token) return { url, token }
    }
  }
  return null
}

/** For tests. */
export function setStore(store: KeyValueStore | null | undefined) {
  instance = store
}
