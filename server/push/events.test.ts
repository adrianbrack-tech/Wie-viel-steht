import { describe, expect, it } from 'vitest'
import { makeMatch } from '../../tests/factories.js'
import { detectEvents, isActive, snapshotOf } from './events.js'

const kinds = (events: ReturnType<typeof detectEvents>) =>
  events.map((event) => ('side' in event ? `${event.kind}:${event.side}` : event.kind))

describe('detectEvents', () => {
  it('stays silent for a match seen for the first time', () => {
    expect(detectEvents(undefined, makeMatch({ homeScore: 2 }))).toEqual([])
  })

  it('detects kick-off', () => {
    const before = snapshotOf(makeMatch({ state: 'pre', phase: null, homeScore: null, awayScore: null }))
    expect(kinds(detectEvents(before, makeMatch()))).toEqual(['kickoff'])
  })

  it('detects goals for both sides and goals ruled out', () => {
    const before = snapshotOf(makeMatch({ homeScore: 1, awayScore: 0 }))
    expect(kinds(detectEvents(before, makeMatch({ homeScore: 2, awayScore: 0 })))).toEqual(['goal:home'])
    expect(kinds(detectEvents(before, makeMatch({ homeScore: 1, awayScore: 1 })))).toEqual(['goal:away'])
    const cancelled = detectEvents(before, makeMatch({ homeScore: 0, awayScore: 0 }))
    expect(cancelled).toMatchObject([{ kind: 'goal', side: 'home', cancelled: true }])
  })

  it('reports a goal and the final whistle that fell between two checks', () => {
    const before = snapshotOf(makeMatch({ homeScore: 1, awayScore: 1, phase: 'second-half' }))
    const after = makeMatch({ state: 'post', phase: null, minute: null, homeScore: 2, awayScore: 1 })
    expect(kinds(detectEvents(before, after))).toEqual(['goal:home', 'final'])
  })

  it('detects red cards and half-time', () => {
    const before = snapshotOf(makeMatch({ phase: 'first-half' }))
    const after = makeMatch({ phase: 'half-time', minute: null, awayRedCards: 1 })
    expect(kinds(detectEvents(before, after))).toEqual(['red-card:away', 'halftime'])
    // Half-time is only reported once.
    expect(detectEvents(snapshotOf(after), after)).toEqual([])
  })

  it('ignores score changes of matches that are not running', () => {
    const before = snapshotOf(makeMatch({ state: 'post', homeScore: 1 }))
    expect(detectEvents(before, makeMatch({ state: 'post', homeScore: 2 }))).toEqual([])
  })
})

describe('isActive', () => {
  const kickoff = Date.parse('2026-12-20T15:30:00Z')

  it('covers live matches, imminent kick-offs and just finished matches', () => {
    expect(isActive(makeMatch(), kickoff + 30 * 60_000)).toBe(true)
    expect(isActive(makeMatch({ state: 'pre' }), kickoff - 60_000)).toBe(true)
    expect(isActive(makeMatch({ state: 'pre' }), kickoff - 30 * 60_000)).toBe(false)
    expect(isActive(makeMatch({ state: 'post' }), kickoff + 2 * 3_600_000)).toBe(true)
    expect(isActive(makeMatch({ state: 'post' }), kickoff + 5 * 3_600_000)).toBe(false)
    expect(isActive(makeMatch({ state: 'postponed' }), kickoff)).toBe(false)
  })
})
