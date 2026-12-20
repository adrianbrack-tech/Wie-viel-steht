/**
 * Web Push contract shared by the API (server/push), the web app (src/lib/push.ts)
 * and the service worker (src/sw.ts).
 */
import { isLeagueId } from './leagues.js'
import type { LeagueId } from './types.js'

/** Events a subscriber can opt into. "goal" also covers goals ruled out by VAR. */
export type PushEventKind = 'goal' | 'red-card' | 'kickoff' | 'halftime' | 'final'

export const PUSH_EVENT_KINDS: readonly PushEventKind[] = ['goal', 'red-card', 'kickoff', 'halftime', 'final']

export const DEFAULT_PUSH_EVENTS: readonly PushEventKind[] = ['goal', 'red-card', 'final']

/** "none" keeps the subscription but mutes everything (Tor-Alarm "Aus"). */
export type PushScope = 'all' | 'favorites' | 'none'

export interface PushPreferences {
  scope: PushScope
  leagues: LeagueId[]
  /** Favourite team ids (LiveScore ids, as used in `Team.id`). */
  teams: string[]
  events: PushEventKind[]
}

/** The browser's `PushSubscription.toJSON()`. */
export interface PushSubscriptionData {
  endpoint: string
  expirationTime?: number | null
  keys: { p256dh: string; auth: string }
}

/** POST /api/push */
export interface PushSubscribeRequest {
  subscription: PushSubscriptionData
  /** Omitted by the service worker after `pushsubscriptionchange`: the previous preferences are kept. */
  preferences?: PushPreferences
  /** Endpoint of the subscription this one replaces. */
  previousEndpoint?: string
}

/** GET /api/push */
export interface PushConfigResponse {
  /** False when the server has no storage configured (see README). */
  enabled: boolean
  publicKey: string | null
  /** Last time the goal check ran – shows whether the scheduler is set up. */
  lastCheck: string | null
}

/** What the service worker receives and turns into a notification. */
export interface PushPayload {
  title: string
  body: string
  /** Notifications with the same tag replace each other. */
  tag: string
  /** Opened on click (path, same origin). */
  url: string
  icon?: string
  timestamp: number
}

const MAX_TEAMS = 100

export function isPushEventKind(value: unknown): value is PushEventKind {
  return typeof value === 'string' && (PUSH_EVENT_KINDS as readonly string[]).includes(value)
}

/** Validates untrusted input; returns null when it is not a usable preference object. */
export function sanitizePreferences(value: unknown): PushPreferences | null {
  if (!value || typeof value !== 'object') return null
  const input = value as Record<string, unknown>
  const scope = input.scope
  if (scope !== 'all' && scope !== 'favorites' && scope !== 'none') return null
  const leagues = Array.isArray(input.leagues) ? [...new Set(input.leagues.filter(isLeagueId))] : []
  const teams = Array.isArray(input.teams)
    ? [...new Set(input.teams.filter((id): id is string => typeof id === 'string' && /^\d{1,12}$/.test(id)))].slice(
        0,
        MAX_TEAMS,
      )
    : []
  const events = Array.isArray(input.events) ? [...new Set(input.events.filter(isPushEventKind))] : []
  return { scope, leagues, teams, events }
}
