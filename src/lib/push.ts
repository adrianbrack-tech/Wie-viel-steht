import type {
  PushConfigResponse,
  PushPreferences,
  PushSubscribeRequest,
  PushSubscriptionData,
} from '../../shared/push.ts'
import type { ApiError } from '../../shared/types.ts'
import { favoritesStore, type FavoriteTeam } from './favorites.ts'
import { settingsStore, type Settings } from './settings.ts'
import { createPersistentStore } from './store.ts'

/**
 * Web Push: subscribe this device, keep the server-side preferences in sync
 * with the settings and favourites, unsubscribe.
 */

export const pushStore = createPersistentStore<{ enabled: boolean }>('wvs:push', { enabled: false }, (value) => ({
  enabled: Boolean(value && typeof value === 'object' && (value as { enabled?: unknown }).enabled === true),
}))

export const usePushEnabled = () => pushStore.useStore().enabled

export const isPushSupported = () =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window

export class PushError extends Error {
  override name = 'PushError'
}

export function preferencesFrom(settings: Settings, favorites: FavoriteTeam[]): PushPreferences {
  return {
    scope: settings.goalAlerts === 'off' ? 'none' : settings.goalAlerts,
    leagues: settings.leagues,
    teams: favorites.map((team) => team.id),
    events: settings.pushEvents,
  }
}

const currentPreferences = () => preferencesFrom(settingsStore.get(), favoritesStore.get())

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers: { accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    })
  } catch {
    throw new PushError('Keine Verbindung. Bitte Internetverbindung prüfen.')
  }
  const data = (await response.json().catch(() => ({}))) as T & Partial<ApiError>
  if (!response.ok) throw new PushError(data.error ?? 'Push ist gerade nicht verfügbar.')
  return data
}

let config: Promise<PushConfigResponse> | null = null

export function fetchPushConfig(): Promise<PushConfigResponse> {
  config ??= call<PushConfigResponse>('GET', '/api/push').catch((error: unknown) => {
    config = null
    throw error
  })
  return config
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = (value + '='.repeat((4 - (value.length % 4)) % 4)).replaceAll('-', '+').replaceAll('_', '/')
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
}

function sameKey(subscription: PushSubscription, publicKey: string): boolean {
  const current = subscription.options.applicationServerKey
  if (!current) return false
  const expected = base64UrlToBytes(publicKey)
  const actual = new Uint8Array(current)
  return actual.length === expected.length && actual.every((byte, index) => byte === expected[index])
}

const registration = () => navigator.serviceWorker.ready

export async function getPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null
  return (await registration()).pushManager.getSubscription()
}

let lastSynced = ''

async function register(subscription: PushSubscription) {
  const preferences = currentPreferences()
  const body: PushSubscribeRequest = {
    subscription: subscription.toJSON() as PushSubscriptionData,
    preferences,
  }
  await call('POST', '/api/push', body)
  lastSynced = JSON.stringify([subscription.endpoint, preferences])
}

/** Asks for permission, subscribes this device and registers it on the server. */
export async function enablePush(): Promise<void> {
  if (!isPushSupported()) throw new PushError('Dieser Browser unterstützt keine Push-Mitteilungen.')
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new PushError(
      permission === 'denied'
        ? 'Mitteilungen sind blockiert. Bitte in den Browser- bzw. System-Einstellungen erlauben.'
        : 'Ohne Erlaubnis können keine Mitteilungen angezeigt werden.',
    )
  }
  const { enabled, publicKey } = await fetchPushConfig()
  if (!enabled || !publicKey) throw new PushError('Push ist auf dem Server noch nicht eingerichtet.')

  const { pushManager } = await registration()
  let subscription = await pushManager.getSubscription()
  if (subscription && !sameKey(subscription, publicKey)) {
    await subscription.unsubscribe()
    subscription = null
  }
  try {
    subscription ??= await pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToBytes(publicKey),
    })
  } catch {
    throw new PushError('Push konnte auf diesem Gerät nicht aktiviert werden. Bitte später nochmals versuchen.')
  }
  await register(subscription)
  pushStore.set({ enabled: true })
}

export async function disablePush(): Promise<void> {
  const subscription = await getPushSubscription()
  pushStore.set({ enabled: false })
  lastSynced = ''
  if (!subscription) return
  await call('DELETE', '/api/push', { endpoint: subscription.endpoint }).catch(() => undefined)
  await subscription.unsubscribe()
}

export async function sendTestPush(): Promise<void> {
  const subscription = await getPushSubscription()
  if (!subscription) throw new PushError('Dieses Gerät ist nicht für Push angemeldet.')
  await call('POST', '/api/push/test', { endpoint: subscription.endpoint })
}

/**
 * Re-registers the device with the current preferences. Runs at start-up (the
 * server may have lost the subscription, or the browser rotated it) and after
 * every change of settings or favourites.
 */
async function sync({ force = false } = {}) {
  if (!pushStore.get().enabled || !isPushSupported()) return
  if (Notification.permission !== 'granted') {
    // Permission revoked in the browser settings.
    pushStore.set({ enabled: false })
    return
  }
  const subscription = await getPushSubscription()
  if (!subscription) {
    await enablePush()
    return
  }
  const key = JSON.stringify([subscription.endpoint, currentPreferences()])
  if (!force && key === lastSynced) return
  await register(subscription)
}

let timer: ReturnType<typeof setTimeout> | undefined

/** Call once at start-up. `navigate` handles clicks on notifications while the app is open. */
export function startPushSync(navigate: (path: string) => void) {
  if (!isPushSupported()) return
  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(() => void sync().catch(() => undefined), 800)
  }
  settingsStore.subscribe(schedule)
  favoritesStore.subscribe(schedule)
  void sync({ force: true }).catch(() => undefined)

  // Clicking a notification while the app is open: navigate inside the app.
  navigator.serviceWorker.addEventListener('message', (event: MessageEvent<{ type?: string; url?: string }>) => {
    if (event.data?.type === 'navigate' && event.data.url?.startsWith('/')) {
      navigate(event.data.url)
    }
  })
}
