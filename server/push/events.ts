import type { Match, MatchPhase, MatchState, Side } from '../../shared/types.js'

/** What the goal check remembers about a match between two runs (kept small for Redis). */
export interface Snapshot {
  s: MatchState
  p: MatchPhase | null
  h: number | null
  a: number | null
  rh: number
  ra: number
}

export const snapshotOf = (match: Match): Snapshot => ({
  s: match.state,
  p: match.phase,
  h: match.homeScore,
  a: match.awayScore,
  rh: match.homeRedCards,
  ra: match.awayRedCards,
})

export type DetectedEvent =
  | { kind: 'goal'; match: Match; side: Side; cancelled: boolean }
  | { kind: 'red-card'; match: Match; side: Side }
  | { kind: 'kickoff' | 'halftime' | 'final'; match: Match }

/**
 * Compares the previous snapshot of a match with its current state and lists
 * what happened in between. A match seen for the first time yields nothing,
 * so a fresh deployment does not fire a burst of stale notifications.
 */
export function detectEvents(previous: Snapshot | undefined, match: Match): DetectedEvent[] {
  if (!previous) return []
  const events: DetectedEvent[] = []
  const current = snapshotOf(match)
  const running = current.s === 'live' || (previous.s === 'live' && current.s === 'post')

  if (previous.s === 'pre' && current.s === 'live') events.push({ kind: 'kickoff', match })

  if (running) {
    for (const side of ['home', 'away'] as const) {
      const before = (side === 'home' ? previous.h : previous.a) ?? 0
      const after = side === 'home' ? current.h : current.a
      if (after === null) continue
      if (after > before) events.push({ kind: 'goal', match, side, cancelled: false })
      else if (after < before) events.push({ kind: 'goal', match, side, cancelled: true })
    }
    if (current.rh > previous.rh) events.push({ kind: 'red-card', match, side: 'home' })
    if (current.ra > previous.ra) events.push({ kind: 'red-card', match, side: 'away' })
  }

  if (current.s === 'live' && current.p === 'half-time' && previous.p !== 'half-time') {
    events.push({ kind: 'halftime', match })
  }
  if (previous.s === 'live' && current.s === 'post') events.push({ kind: 'final', match })
  return events
}

/**
 * Whether a match can produce events right now. When nothing qualifies the
 * check skips the database entirely (keeps the free Redis tier untouched
 * outside match hours).
 */
export function isActive(match: Match, now = Date.now()): boolean {
  const kickoff = Date.parse(match.kickoff)
  if (match.state === 'live' || match.state === 'interrupted') return true
  if (match.state === 'pre') return kickoff - now < 3 * 60_000 && now - kickoff < 3 * 3_600_000
  // Just finished: one more run records the final whistle.
  if (match.state === 'post') return now - kickoff < 3 * 3_600_000
  return false
}
