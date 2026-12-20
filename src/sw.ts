/// <reference lib="webworker" />
/**
 * Service worker: offline cache (Workbox) and Web Push notifications.
 * Built by vite-plugin-pwa (injectManifest) – `self.__WB_MANIFEST` is replaced
 * with the precache list at build time.
 */
import { CacheableResponsePlugin } from 'workbox-cacheable-response'
import { clientsClaim } from 'workbox-core'
import { ExpirationPlugin } from 'workbox-expiration'
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { CacheFirst, NetworkFirst } from 'workbox-strategies'
import type { PushPayload, PushSubscribeRequest } from '../shared/push.ts'

declare const self: ServiceWorkerGlobalScope

// ---------------------------------------------------------------------------
// Offline support
// ---------------------------------------------------------------------------

void self.skipWaiting()
clientsClaim()

// oxlint-disable-next-line no-underscore-dangle -- injection point name defined by Workbox
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()

registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html'), { denylist: [/^\/api\//] }))

registerRoute(
  ({ url, request }) => url.origin === self.location.origin && url.pathname.startsWith('/api/') && request.method === 'GET',
  new NetworkFirst({
    cacheName: 'api',
    networkTimeoutSeconds: 6,
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 }),
    ],
  }),
)

registerRoute(
  ({ url }) => url.hostname === 'storage.livescore.com' || url.hostname === 'a.espncdn.com',
  new CacheFirst({
    cacheName: 'logos',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 30 }),
    ],
  }),
)

// ---------------------------------------------------------------------------
// Push notifications
// ---------------------------------------------------------------------------

function parsePayload(event: PushEvent): PushPayload {
  try {
    const data = event.data?.json() as Partial<PushPayload> | undefined
    if (data?.title) {
      return {
        title: data.title,
        body: data.body ?? '',
        tag: data.tag ?? 'wvs',
        url: data.url ?? '/',
        icon: data.icon,
        timestamp: data.timestamp ?? Date.now(),
      }
    }
  } catch {
    // Not JSON – fall through to a generic message.
  }
  return { title: 'Wie viel steht?', body: event.data?.text() ?? '', tag: 'wvs', url: '/', timestamp: Date.now() }
}

self.addEventListener('push', (event) => {
  const payload = parsePayload(event)
  // Safari revokes the subscription if a push does not show a notification, so always show one.
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      tag: payload.tag,
      icon: payload.icon ?? '/pwa-192x192.png',
      badge: '/badge-96x96.png',
      lang: 'de-CH',
      data: { url: payload.url },
      // Not in TypeScript's DOM types yet, but supported by Chromium/Firefox.
      ...({ renotify: true, timestamp: payload.timestamp } as NotificationOptions),
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const path = (event.notification.data as { url?: string } | null)?.url ?? '/'
  const target = new URL(path, self.location.origin)
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const client = windows.find((entry) => new URL(entry.url).origin === target.origin)
      if (client) {
        await client.focus()
        // The app listens for this and navigates client-side (keeps its state).
        // oxlint-disable-next-line unicorn/require-post-message-target-origin -- Client.postMessage has no targetOrigin
        client.postMessage({ type: 'navigate', url: target.pathname + target.search })
        return
      }
      await self.clients.openWindow(target.href)
    })(),
  )
})

/** The browser rotated the subscription – re-register it with the same preferences. */
self.addEventListener('pushsubscriptionchange', (event) => {
  const change = event as Event & {
    oldSubscription?: PushSubscription | null
    newSubscription?: PushSubscription | null
    waitUntil(promise: Promise<unknown>): void
  }
  change.waitUntil(
    (async () => {
      const options = change.oldSubscription?.options
      const subscription =
        change.newSubscription ??
        (options?.applicationServerKey
          ? await self.registration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: options.applicationServerKey,
            })
          : null)
      if (!subscription) return
      const body: PushSubscribeRequest = {
        subscription: subscription.toJSON() as PushSubscribeRequest['subscription'],
        previousEndpoint: change.oldSubscription?.endpoint,
      }
      await fetch('/api/push', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
    })(),
  )
})
