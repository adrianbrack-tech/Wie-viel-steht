import type { Match, MatchEvent } from '../../shared/types.js'
import { fetchIncidents } from '../livescore/client.js'
import { toEvents } from '../livescore/normalize.js'
import { loadDayMatches } from '../matches.js'
import { daysBetween } from '../time.js'
import { detectEvents, isActive, snapshotOf, type DetectedEvent, type Snapshot } from './events.js'
import type { KeyValueStore } from './kv.js'
import { buildDelivery, wants, type Delivery } from './messages.js'
import { getVapidConfig, sendPush, type SendOutcome, type VapidConfig } from './sender.js'
import { listSubscriptions, removeSubscription, type StoredSubscription } from './subscriptions.js'

const STATE_KEY = 'wvs:push:state'
const LOCK_KEY = 'wvs:push:lock'
const HEARTBEAT_KEY = 'wvs:push:heartbeat'
/** Two runs never overlap, and a public endpoint cannot be used to hammer the provider. */
const LOCK_SECONDS = 15
const SEND_CONCURRENCY = 16

interface StoredState {
  checkedAt: string
  matches: Record<string, Snapshot>
}

export interface CheckResult {
  status: 'idle' | 'locked' | 'checked'
  checkedAt: string
  matches: number
  live: number
  events: { match: string; kind: DetectedEvent['kind']; side?: string }[]
  sent: number
  failed: number
  removed: number
}

export interface CheckDependencies {
  store: KeyValueStore
  now?: () => Date
  loadMatches?: () => Promise<Match[]>
  loadEvents?: (matchId: string) => Promise<MatchEvent[]>
  send?: (subscription: StoredSubscription, delivery: Delivery, vapid: VapidConfig) => Promise<SendOutcome>
}

const isoDate = (date: Date) => date.toISOString().slice(0, 10)

/** Today's matches (UTC) plus yesterday's in the small hours, when late kick-offs may still run. */
async function loadCurrentMatches(now: Date): Promise<Match[]> {
  const today = isoDate(now)
  const days = [today]
  if (now.getUTCHours() < 4) days.unshift(isoDate(new Date(now.getTime() - 86_400_000)))
  const lists = await Promise.all(days.map((day) => loadDayMatches(day, 0, { fresh: true })))
  const byId = new Map<string, Match>()
  for (const match of lists.flat()) byId.set(match.id, match)
  return [...byId.values()]
}

async function loadMatchEvents(matchId: string): Promise<MatchEvent[]> {
  try {
    return toEvents(await fetchIncidents(matchId))
  } catch {
    return []
  }
}

async function mapLimit<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = []
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await task(items[index] as T)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

let lastHeartbeat = 0
let lastRun = 0

/**
 * One pass of the goal check: load today's matches, compare them with the
 * previous pass and push what happened to everyone who asked for it.
 */
export async function runCheck({
  store,
  now = () => new Date(),
  loadMatches,
  loadEvents = loadMatchEvents,
  send = (entry, delivery, vapid) => sendPush(entry.subscription, delivery, vapid),
}: CheckDependencies): Promise<CheckResult> {
  const startedAt = now()
  const matches = await (loadMatches ?? (() => loadCurrentMatches(startedAt)))()
  const result: CheckResult = {
    status: 'idle',
    checkedAt: startedAt.toISOString(),
    matches: matches.length,
    live: matches.filter((match) => match.state === 'live').length,
    events: [],
    sent: 0,
    failed: 0,
    removed: 0,
  }

  if (!matches.some((match) => isActive(match, startedAt.getTime()))) {
    // Nothing can happen – only leave a sign of life now and then (for the settings screen).
    if (startedAt.getTime() - lastHeartbeat > 10 * 60_000) {
      lastHeartbeat = startedAt.getTime()
      await store.set(HEARTBEAT_KEY, result.checkedAt, { ex: 7 * 86_400 })
    }
    return result
  }

  // Cheap first line of defence per instance, then the shared lock in the store.
  if (startedAt.getTime() - lastRun < LOCK_SECONDS * 1000 * 0.66) return { ...result, status: 'locked' }
  if (!(await store.set(LOCK_KEY, result.checkedAt, { ex: LOCK_SECONDS, nx: true }))) {
    return { ...result, status: 'locked' }
  }
  result.status = 'checked'
  lastRun = startedAt.getTime()

  const raw = await store.get(STATE_KEY)
  const previous = raw ? (JSON.parse(raw) as StoredState) : null
  // State older than a day belongs to other matches – start fresh.
  const usable = previous && Math.abs(daysBetween(previous.checkedAt.slice(0, 10), isoDate(startedAt))) <= 1
  const before = usable ? previous.matches : {}

  const detected: DetectedEvent[] = []
  const snapshots: Record<string, Snapshot> = {}
  for (const match of matches) {
    detected.push(...detectEvents(before[match.id], match))
    snapshots[match.id] = snapshotOf(match)
  }
  const state: StoredState = { checkedAt: result.checkedAt, matches: snapshots }
  await Promise.all([
    store.set(STATE_KEY, JSON.stringify(state), { ex: 3 * 86_400 }),
    store.set(HEARTBEAT_KEY, result.checkedAt, { ex: 7 * 86_400 }),
  ])
  lastHeartbeat = startedAt.getTime()

  result.events = detected.map((event) => ({
    match: `${event.match.home.name} – ${event.match.away.name}`,
    kind: event.kind,
    ...('side' in event ? { side: event.side } : {}),
  }))
  if (!detected.length) return result

  const subscriptions = await listSubscriptions(store)
  const jobs: { entry: StoredSubscription; delivery: Delivery }[] = []
  const needsDetails = new Set(
    detected.filter((event) => event.kind === 'goal' || event.kind === 'red-card').map((event) => event.match.id),
  )
  const details = new Map(
    await Promise.all([...needsDetails].map(async (id) => [id, await loadEvents(id)] as const)),
  )
  for (const event of detected) {
    const recipients = subscriptions.filter((entry) => wants(entry.preferences, event))
    if (!recipients.length) continue
    const delivery = buildDelivery(event, details.get(event.match.id) ?? [], startedAt.getTime())
    for (const entry of recipients) jobs.push({ entry, delivery })
  }
  if (!jobs.length) return result

  const vapid = await getVapidConfig(store)
  const outcomes = await mapLimit(jobs, SEND_CONCURRENCY, async (job) => ({
    endpoint: job.entry.subscription.endpoint,
    outcome: await send(job.entry, job.delivery, vapid),
  }))
  const gone = new Set(outcomes.filter(({ outcome }) => outcome === 'gone').map(({ endpoint }) => endpoint))
  result.sent = outcomes.filter(({ outcome }) => outcome === 'sent').length
  result.failed = outcomes.filter(({ outcome }) => outcome === 'failed').length
  result.removed = gone.size
  if (gone.size) await removeSubscription(store, ...gone)
  return result
}

export async function lastCheck(store: KeyValueStore): Promise<string | null> {
  return store.get(HEARTBEAT_KEY)
}

/** For tests. */
export function resetHeartbeat() {
  lastHeartbeat = 0
  lastRun = 0
}
