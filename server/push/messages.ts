import { getLeague } from '../../shared/leagues.js'
import type { PushEventKind, PushPayload, PushPreferences } from '../../shared/push.js'
import type { Match, MatchEvent, Side } from '../../shared/types.js'
import type { DetectedEvent } from './events.js'

/** How a detected event is delivered by the push service. */
export interface Delivery {
  payload: PushPayload
  /** Seconds the push service keeps the message for an offline device. */
  ttl: number
  urgency: 'normal' | 'high'
  /** Undelivered messages with the same topic replace each other (max. 32 chars). */
  topic: string
}

const team = (match: Match, side: Side) => (side === 'home' ? match.home : match.away)
const scoreLine = (match: Match) =>
  `${match.home.name} ${match.homeScore ?? 0}:${match.awayScore ?? 0} ${match.away.name}`
const clock = (match: Match) => (match.minute ? ` · ${match.minute}` : '')
const minuteOf = (event: MatchEvent) =>
  event.addedTime ? `${event.minute}+${event.addedTime}'` : `${event.minute}'`

const GOAL_SUFFIX: Partial<Record<MatchEvent['kind'], string>> = {
  'penalty-goal': ' (Penalty)',
  'own-goal': ' (Eigentor)',
}

/** The goal that produced the current score – incidents can lag behind the score, so this may be undefined. */
export function findGoal(events: MatchEvent[], match: Match, side: Side): MatchEvent | undefined {
  const goals = events.filter((event) => event.score !== null)
  return (
    goals.findLast((event) => event.score?.[0] === match.homeScore && event.score?.[1] === match.awayScore) ??
    goals.findLast((event) => event.side === side && event.kind !== 'own-goal')
  )
}

export function findRedCard(events: MatchEvent[], side: Side): MatchEvent | undefined {
  return events.findLast(
    (event) => event.side === side && (event.kind === 'red-card' || event.kind === 'second-yellow'),
  )
}

function finalSuffix(match: Match): string {
  if (match.decidedBy === 'penalties' && match.homePenalties !== null && match.awayPenalties !== null) {
    return ` (n.E. ${match.homePenalties}:${match.awayPenalties})`
  }
  return match.decidedBy === 'extra-time' ? ' n.V.' : ''
}

/**
 * Builds the German notification text. `events` are the match incidents
 * (may be empty when the provider has not caught up yet).
 */
export function buildDelivery(detected: DetectedEvent, events: MatchEvent[], now = Date.now()): Delivery {
  const { match } = detected
  const league = getLeague(match.leagueId)
  const base = { url: `/spiel/${match.id}`, timestamp: now, icon: league.logo }

  switch (detected.kind) {
    case 'goal': {
      const scorer = team(match, detected.side)
      if (detected.cancelled) {
        return {
          payload: {
            ...base,
            title: '❌ Tor aberkannt',
            body: `${scoreLine(match)}${clock(match)}\nDas Tor von ${scorer.name} zählt nicht.`,
            tag: `${match.id}-goal`,
            icon: scorer.logo ?? base.icon,
          },
          ttl: 1800,
          urgency: 'high',
          topic: `m${match.id}g`,
        }
      }
      const goal = findGoal(events, match, detected.side)
      const detail = goal ? `\n${goal.player}${GOAL_SUFFIX[goal.kind] ?? ''} · ${minuteOf(goal)}` : ''
      return {
        payload: {
          ...base,
          title: `⚽ Tor für ${scorer.name}!`,
          body: `${scoreLine(match)}${goal ? '' : clock(match)}${detail}`,
          tag: `${match.id}-goal`,
          icon: scorer.logo ?? base.icon,
        },
        ttl: 1800,
        urgency: 'high',
        topic: `m${match.id}g`,
      }
    }
    case 'red-card': {
      const offender = team(match, detected.side)
      const card = findRedCard(events, detected.side)
      const title = card?.kind === 'second-yellow' ? `🟨🟥 Gelb-Rot für ${offender.name}` : `🟥 Rot für ${offender.name}`
      const detail = card ? `${card.player} · ${minuteOf(card)}\n` : ''
      return {
        payload: {
          ...base,
          title,
          body: `${detail}${scoreLine(match)}${card ? '' : clock(match)}`,
          tag: `${match.id}-red`,
          icon: offender.logo ?? base.icon,
        },
        ttl: 1800,
        urgency: 'high',
        topic: `m${match.id}r`,
      }
    }
    case 'kickoff':
      return {
        payload: {
          ...base,
          title: '▶️ Anpfiff',
          body: `${match.home.name} – ${match.away.name}\n${league.name}`,
          tag: `${match.id}-status`,
        },
        ttl: 600,
        urgency: 'normal',
        topic: `m${match.id}s`,
      }
    case 'halftime':
      return {
        payload: { ...base, title: '⏸️ Halbzeit', body: `${scoreLine(match)}\n${league.name}`, tag: `${match.id}-status` },
        ttl: 900,
        urgency: 'normal',
        topic: `m${match.id}s`,
      }
    case 'final':
      return {
        payload: {
          ...base,
          title: '🏁 Schlusspfiff',
          body: `${scoreLine(match)}${finalSuffix(match)}\n${league.name}`,
          tag: `${match.id}-status`,
        },
        ttl: 3600,
        urgency: 'high',
        topic: `m${match.id}s`,
      }
  }
}

export function testDelivery(now = Date.now()): Delivery {
  return {
    payload: {
      title: '✅ Push funktioniert!',
      body: 'So kommen Tore, Rote Karten und Resultate aufs Handy – auch wenn die App geschlossen ist.',
      tag: 'test',
      url: '/',
      timestamp: now,
    },
    ttl: 300,
    urgency: 'high',
    topic: 'test',
  }
}

/** Whether a subscriber wants to hear about this event. */
export function wants(preferences: PushPreferences, detected: DetectedEvent): boolean {
  if (preferences.scope === 'none') return false
  const kind: PushEventKind = detected.kind
  if (!preferences.events.includes(kind)) return false
  const { match } = detected
  const favorite = preferences.teams.includes(match.home.id) || preferences.teams.includes(match.away.id)
  if (preferences.scope === 'favorites') return favorite
  return favorite || preferences.leagues.includes(match.leagueId)
}
