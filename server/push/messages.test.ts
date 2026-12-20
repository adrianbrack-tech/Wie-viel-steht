import { describe, expect, it } from 'vitest'
import type { PushPreferences } from '../../shared/push.js'
import type { MatchEvent } from '../../shared/types.js'
import { BASEL, ZURICH, makeMatch } from '../../tests/factories.js'
import { buildDelivery, wants } from './messages.js'

const goal = (overrides: Partial<MatchEvent>): MatchEvent => ({
  id: 'x',
  kind: 'goal',
  side: 'home',
  period: 2,
  minute: 67,
  addedTime: null,
  player: 'Xherdan Shaqiri',
  secondaryPlayer: null,
  score: [2, 1],
  note: null,
  ...overrides,
})

describe('buildDelivery', () => {
  const match = makeMatch({ homeScore: 2, awayScore: 1, minute: "68'" })

  it('names team, score and scorer of a goal', () => {
    const { payload, urgency, topic } = buildDelivery(
      { kind: 'goal', match, side: 'home', cancelled: false },
      [goal({ kind: 'penalty-goal' })],
    )
    expect(payload.title).toBe('⚽ Tor für FC Basel!')
    expect(payload.body).toBe("FC Basel 2:1 FC Zürich\nXherdan Shaqiri (Penalty) · 67'")
    expect(payload.url).toBe('/spiel/1001')
    expect(payload.icon).toBe(BASEL.logo)
    expect(payload.tag).toBe('1001-goal')
    expect(urgency).toBe('high')
    expect(topic).toMatch(/^[\w-]{1,32}$/)
  })

  it('falls back to the live minute when the scorer is not known yet', () => {
    const { payload } = buildDelivery({ kind: 'goal', match, side: 'home', cancelled: false }, [])
    expect(payload.body).toBe("FC Basel 2:1 FC Zürich · 68'")
  })

  it('describes goals ruled out, red cards and the final whistle', () => {
    expect(buildDelivery({ kind: 'goal', match, side: 'away', cancelled: true }, []).payload.title).toBe(
      '❌ Tor aberkannt',
    )
    const red = buildDelivery({ kind: 'red-card', match, side: 'away' }, [
      goal({ kind: 'second-yellow', side: 'away', player: 'Mirlind Kryeziu', score: null, minute: 55 }),
    ]).payload
    expect(red.title).toBe(`🟨🟥 Gelb-Rot für ${ZURICH.name}`)
    expect(red.body).toBe("Mirlind Kryeziu · 55'\nFC Basel 2:1 FC Zürich")

    const final = makeMatch({ state: 'post', homeScore: 1, awayScore: 1, decidedBy: 'penalties', homePenalties: 4, awayPenalties: 3 })
    expect(buildDelivery({ kind: 'final', match: final }, []).payload.body).toBe(
      'FC Basel 1:1 FC Zürich (n.E. 4:3)\nSuper League',
    )
  })
})

describe('wants', () => {
  const base: PushPreferences = { scope: 'all', leagues: ['super-league'], teams: [], events: ['goal'] }
  const event = { kind: 'goal' as const, match: makeMatch(), side: 'home' as const, cancelled: false }

  it('respects league, event and scope preferences', () => {
    expect(wants(base, event)).toBe(true)
    expect(wants({ ...base, events: ['final'] }, event)).toBe(false)
    expect(wants({ ...base, leagues: ['premier-league'] }, event)).toBe(false)
    expect(wants({ ...base, scope: 'none' }, event)).toBe(false)
    expect(wants({ ...base, scope: 'favorites' }, event)).toBe(false)
    expect(wants({ ...base, scope: 'favorites', leagues: [], teams: [ZURICH.id] }, event)).toBe(true)
    // Favourite teams are followed even when their league is switched off.
    expect(wants({ ...base, leagues: [], teams: [BASEL.id] }, event)).toBe(true)
  })
})
