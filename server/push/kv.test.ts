import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryStore, RedisRestStore } from './kv.js'

/** Emulates the Upstash REST API (POST [command, ...args] → { result }) on top of the memory store. */
function fakeUpstash() {
  const backing = new MemoryStore()
  const commands: unknown[][] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init: RequestInit) => {
      expect(new Headers(init.headers).get('authorization')).toBe('Bearer token')
      const [command, key, ...args] = JSON.parse(String(init.body)) as [string, string, ...(string | number)[]]
      commands.push([command, key, ...args])
      let result: unknown
      switch (command) {
        case 'SET': {
          const ex = args.indexOf('EX')
          const ok = await backing.set(key, String(args[0]), {
            ex: ex >= 0 ? Number(args[ex + 1]) : undefined,
            nx: args.includes('NX'),
          })
          result = ok ? 'OK' : null
          break
        }
        case 'GET':
          result = await backing.get(key)
          break
        case 'HSET':
          await backing.hset(key, String(args[0]), String(args[1]))
          result = 1
          break
        case 'HGET':
          result = await backing.hget(key, String(args[0]))
          break
        case 'HGETALL':
          result = Object.entries(await backing.hgetall(key)).flat()
          break
        case 'HLEN':
          result = await backing.hlen(key)
          break
        case 'HDEL':
          await backing.hdel(key, ...args.map(String))
          result = args.length
          break
        default:
          return Response.json({ error: `ERR unknown command '${command}'` }, { status: 400 })
      }
      return Response.json({ result })
    }),
  )
  return commands
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('RedisRestStore', () => {
  it('speaks the Upstash REST protocol', async () => {
    const commands = fakeUpstash()
    const store = new RedisRestStore('https://eu1-example.upstash.io/', 'token')

    expect(await store.set('lock', '1', { ex: 15, nx: true })).toBe(true)
    expect(await store.set('lock', '2', { ex: 15, nx: true })).toBe(false)
    expect(await store.get('lock')).toBe('1')
    expect(await store.get('missing')).toBeNull()

    await store.hset('subs', 'a', '{"x":1}')
    await store.hset('subs', 'b', '{"x":2}')
    expect(await store.hgetall('subs')).toEqual({ a: '{"x":1}', b: '{"x":2}' })
    expect(await store.hlen('subs')).toBe(2)
    await store.hdel('subs', 'a')
    expect(await store.hget('subs', 'a')).toBeNull()

    expect(commands[0]).toEqual(['SET', 'lock', '1', 'EX', 15, 'NX'])
  })

  it('throws on errors so the caller can report them', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: 'WRONGPASS' }, { status: 401 })))
    await expect(new RedisRestStore('https://x.upstash.io', 'token').get('k')).rejects.toThrow('WRONGPASS')
  })
})
