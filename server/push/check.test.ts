import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PushPreferences } from '../../shared/push.js'
import type { Match } from '../../shared/types.js'
import { makeMatch } from '../../tests/factories.js'
import { resetHeartbeat, runCheck } from './check.js'
import { MemoryStore } from './kv.js'
import type { Delivery } from './messages.js'
import type { SendOutcome } from './sender.js'
import { listSubscriptions, saveSubscription, type StoredSubscription } from './subscriptions.js'

const NOW = new Date('2026-12-20T16:00:00Z')

const subscription = (n: number) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/device-${n}`,
  keys: { p256dh: 'B'.repeat(87), auth: 'A'.repeat(22) },
})

const everything: PushPreferences = {
  scope: 'all',
  leagues: ['super-league'],
  teams: [],
  events: ['goal', 'red-card', 'kickoff', 'halftime', 'final'],
}

describe('runCheck', () => {
  let store: MemoryStore
  let matches: Match[]
  let sent: { endpoint: string; delivery: Delivery }[]
  let outcome: SendOutcome

  const check = () =>
    runCheck({
      store,
      now: () => new Date(), // follows the fake timers
      loadMatches: async () => matches,
      loadEvents: async () => [],
      send: async (entry: StoredSubscription, delivery: Delivery) => {
        sent.push({ endpoint: entry.subscription.endpoint, delivery })
        return outcome
      },
    })

  /** The next pass starts after the 15 s lock has expired. */
  const nextPass = () => vi.advanceTimersByTime(20_000)

  beforeEach(async () => {
    vi.useFakeTimers({ now: NOW })
    resetHeartbeat()
    store = new MemoryStore()
    matches = [makeMatch({ homeScore: 0, awayScore: 0 })]
    sent = []
    outcome = 'sent'
    await saveSubscription(store, subscription(1), everything, null)
    await saveSubscription(store, subscription(2), { ...everything, scope: 'favorites' }, null)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('remembers the first state, then notifies interested devices about changes', async () => {
    const first = await check()
    expect(first).toMatchObject({ status: 'checked', events: [], sent: 0 })

    nextPass()
    matches = [makeMatch({ homeScore: 1, awayScore: 0 })]
    const second = await check()
    expect(second.events).toEqual([{ match: 'FC Basel – FC Zürich', kind: 'goal', side: 'home' }])
    // Only device 1 follows all Super League matches; device 2 has no favourites.
    expect(sent.map(({ endpoint }) => endpoint)).toEqual([subscription(1).endpoint])
    expect(sent[0]?.delivery.payload.title).toBe('⚽ Tor für FC Basel!')

    // Unchanged state: nothing new.
    nextPass()
    expect((await check()).events).toEqual([])
    expect(sent).toHaveLength(1)
  })

  it('does not run twice within the lock window', async () => {
    await check()
    expect((await check()).status).toBe('locked')
  })

  it('skips the database when no match can change', async () => {
    matches = [makeMatch({ state: 'pre', kickoff: '2026-12-20T19:00:00.000Z' })]
    const result = await check()
    expect(result.status).toBe('idle')
    expect(await store.get('wvs:push:state')).toBeNull()
  })

  it('removes subscriptions the push service reports as gone', async () => {
    await check()
    nextPass()
    matches = [makeMatch({ homeScore: 0, awayScore: 1 })]
    outcome = 'gone'
    const result = await check()
    expect(result).toMatchObject({ sent: 0, removed: 1 })
    expect((await listSubscriptions(store)).map((entry) => entry.subscription.endpoint)).toEqual([
      subscription(2).endpoint,
    ])
  })
})
