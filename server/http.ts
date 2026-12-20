import type { ApiError } from '../shared/types.js'
import { UpstreamError } from './livescore/client.js'

/** How long CDNs may serve a response before asking us again. */
export type CacheProfile = 'live' | 'short' | 'long' | 'none'

const CDN_CACHE: Record<CacheProfile, string> = {
  live: 'public, max-age=10, stale-while-revalidate=30',
  short: 'public, max-age=60, stale-while-revalidate=120',
  long: 'public, max-age=600, stale-while-revalidate=3600',
  none: 'no-store',
}

export function json(body: unknown, status = 200, cache: CacheProfile = 'none'): Response {
  const headers = new Headers({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': cache === 'none' ? 'no-store' : 'public, max-age=0, must-revalidate',
    'x-content-type-options': 'nosniff',
  })
  if (cache !== 'none') {
    headers.set('cdn-cache-control', CDN_CACHE[cache])
    headers.set('vercel-cdn-cache-control', CDN_CACHE[cache])
  }
  return new Response(JSON.stringify(body), { status, headers })
}

export const fail = (status: number, error: string) => json({ error } satisfies ApiError, status)

export async function guard(handler: () => Promise<Response>): Promise<Response> {
  try {
    return await handler()
  } catch (error) {
    console.error('[api]', error)
    if (error instanceof UpstreamError || (error instanceof Error && error.name === 'TimeoutError')) {
      return fail(502, 'Die Datenquelle ist gerade nicht erreichbar. Bitte gleich nochmals versuchen.')
    }
    return fail(500, 'Unerwarteter Fehler.')
  }
}
