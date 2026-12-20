import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Connect, Plugin } from 'vite'
import { handleApiRequest } from './handlers.js'

/**
 * Serves the /api endpoints from the Vite dev and preview servers so the app
 * works locally exactly like on Vercel.
 */
export function apiPlugin(): Plugin {
  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    if (!req.url?.startsWith('/api/')) return next()
    void respond(req, res).catch(next)
  }
  return {
    name: 'wie-viel-steht:api',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

async function respond(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
  const response = await handleApiRequest(new Request(url, { method: req.method }))
  res.statusCode = response.status
  response.headers.forEach((value, key) => res.setHeader(key, value))
  res.end(req.method === 'HEAD' ? undefined : await response.text())
}
