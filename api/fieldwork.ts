import type { IncomingMessage, ServerResponse } from 'node:http'
import { createHandler } from '../server/handler.js'
import { postgresStore } from '../server/postgres.js'

let handler: ReturnType<typeof createHandler> | undefined

export default function fieldworkApi(req: IncomingMessage, res: ServerResponse) {
  const database = process.env.DATABASE_URL
  const email = process.env.FIELDWORK_REVIEWER_EMAIL?.trim().toLowerCase()
  const password = process.env.FIELDWORK_REVIEWER_PASSWORD
  if (!handler && database && email && password) {
    handler = createHandler(postgresStore(database), {
      demo: false,
      secureCookies: process.env.VERCEL === '1',
      useVercelClientIp: process.env.VERCEL === '1',
      accounts: new Map([[email, password]]),
    })
  }
  if (handler) {
    const url = new URL(req.url ?? '/', 'http://fieldwork.invalid')
    if (url.pathname === '/api/fieldwork') {
      const route = url.searchParams.get('route') ?? ''
      req.url = '/api/' + route
    }
    return handler(req, res)
  }
  res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify({ message: 'Shorty needs a database and reviewer credentials before it can open.' }))
}
