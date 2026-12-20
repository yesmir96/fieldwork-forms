import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { isIP } from 'node:net'
import { z } from 'zod'
import { answerErrors, draftSchema, publicationErrors } from '../src/model.js'
import type { Draft, Form, ResponseEntry } from '../src/model.js'
import type { FormStore } from './store.js'

type Configuration = {
  demo: boolean
  secureCookies: boolean
  useVercelClientIp?: boolean
  accounts: ReadonlyMap<string, string>
}
type Request = IncomingMessage & { body?: unknown }
const sessionKey = 'fieldwork_session'
const sessionDuration = 8 * 60 * 60
const submissionLimit = 10
const submissionWindow = 60_000
const loginSchema = z.object({ email: z.email().max(254), password: z.string().max(256) })
const responseSchema = z.object({
  revision: z.uuid(),
  submissionId: z.uuid().optional(),
  answers: z.record(z.uuid(), z.union([z.string().max(4000), z.array(z.string().max(120)).max(20)])),
})

export function newForm(draft: Draft = { title: 'Untitled form', description: '', questions: [] }): Form {
  const createdAt = new Date().toISOString()
  return { id: randomUUID(), draft, publication: null, wasPublished: false, createdAt, updatedAt: createdAt, responses: [] }
}

function send(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}

function secretMatches(password: string, expected?: string) {
  const digest = (value: string) => createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(password), digest(expected ?? '')) && expected !== undefined
}

function sessionDigest(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function submissionClientKey(req: Request, formId: string, resetAt: number, useVercelClientIp?: boolean) {
  const forwarded = useVercelClientIp ? req.headers['x-vercel-forwarded-for'] : undefined
  const ip = typeof forwarded === 'string' && isIP(forwarded) ? forwarded : req.socket.remoteAddress ?? 'unknown'
  return createHash('sha256').update(JSON.stringify([formId, resetAt, ip])).digest('hex')
}

async function json(req: Request): Promise<unknown> {
  if (!req.headers['content-type']?.startsWith('application/json')) return null
  if (req.body !== undefined && typeof req.body === 'object') return req.body
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buffer = Buffer.from(chunk)
    size += buffer.length
    if (size > 256 * 1024) throw new Error('Request body is too large.')
    chunks.push(buffer)
  }
  try {
    return JSON.parse(typeof req.body === 'string' ? req.body : Buffer.concat(chunks).toString('utf8'))
  } catch {
    return null
  }
}

export function createHandler(store: FormStore, configuration: Configuration) {
  const cookieFlags = '; Path=/; HttpOnly; SameSite=Lax' + (configuration.secureCookies ? '; Secure' : '')
  const configurationError = 'Hosted storage or reviewer credentials haven’t been configured.'
  const changed = { message: 'This form changed. Reload the page to get the latest version.' }
  const draftChanged = { code: 'draft_conflict', message: 'A newer draft has been saved. Review both versions before saving your changes.' }
  const closed = { message: 'This form is no longer accepting responses.' }

  async function handle(req: Request, res: ServerResponse) {
    const method = req.method ?? 'GET'
    const path = (req.url ?? '/').split('?')[0].replace(/^\/api(?=\/|$)/, '').split('/').filter(Boolean)
    const [resource, id, action] = path
    const rawToken = req.headers.cookie?.split(';').map(part => part.trim())
      .find(part => part.startsWith(sessionKey + '='))?.slice(sessionKey.length + 1)
    const token = rawToken && z.uuid().safeParse(rawToken).success ? sessionDigest(rawToken) : ''
    if (method !== 'GET' && req.headers['sec-fetch-site'] === 'cross-site') {
      return send(res, 403, { message: 'Open Shorty directly and try again.' })
    }
    if (resource === 'session' && path.length === 1) {
      if (method === 'GET') {
        return send(res, 200, { owner: token ? await store.ownerForSession(token) : null, demo: configuration.demo })
      }
      if (method === 'POST') {
        if (!configuration.accounts.size) return send(res, 503, { message: configurationError })
        const input = loginSchema.safeParse(await json(req))
        const email = input.success ? input.data.email.toLowerCase().trim() : ''
        if (!input.success || !secretMatches(input.data.password, configuration.accounts.get(email))) {
          return send(res, 401, { message: 'That email and password didn’t match. Try again.' })
        }
        const newToken = randomUUID()
        if (token) await store.removeSession(token)
        await store.addSession(sessionDigest(newToken), email, Date.now() + sessionDuration * 1000)
        res.setHeader('Set-Cookie', `${sessionKey}=${newToken}${cookieFlags}; Max-Age=${sessionDuration}`)
        return send(res, 200, { owner: email, demo: configuration.demo })
      }
      if (method === 'DELETE') {
        if (token) await store.removeSession(token)
        res.setHeader('Set-Cookie', `${sessionKey}=${cookieFlags}; Max-Age=0`)
        return send(res, 200, {})
      }
    }

    const owner = resource === 'forms' && token ? await store.ownerForSession(token) : null
    if (resource === 'forms' && !owner) return send(res, 401, { message: 'Sign in to your workspace.' })
    if (resource === 'forms' && owner && path.length === 1) {
      if (method === 'GET') return send(res, 200, (await store.list(owner)).map(document => JSON.parse(document) as Form))
      if (method === 'POST') {
        const form = newForm()
        await store.insert(owner, form)
        return send(res, 201, form)
      }
    }
    const missing = { message: 'This form could not be found.' }
    if (!id || !z.uuid().safeParse(id).success || (resource !== 'forms' && resource !== 'public') || path.length > 3) {
      return send(res, 404, missing)
    }
    if (resource === 'forms' && owner && method === 'DELETE' && !action) {
      const removed = await store.remove(owner, id)
      return send(res, removed ? 200 : 404, removed ? {} : missing)
    }

    const row = await store.find(id)
    if (!row || resource === 'forms' && row.owner !== owner) return send(res, 404, missing)
    const form = JSON.parse(row.document) as Form

    if (resource === 'public') {
      if (action) return send(res, 404, missing)
      const publication = form.publication
      if (method !== 'POST' && !publication) return send(res, form.wasPublished ? 410 : 404, form.wasPublished ? closed : missing)
      if (method === 'GET') return send(res, 200, publication)

      if (method === 'POST') {
        const input = responseSchema.safeParse(await json(req))
        if (!input.success) {
          if (!publication) return send(res, form.wasPublished ? 410 : 404, form.wasPublished ? closed : missing)
          return send(res, 400, { message: 'Check your answers and try again.' })
        }
        const { answers, revision, submissionId } = input.data
        const fingerprint = submissionId ? createHash('sha256')
          .update(JSON.stringify([revision, Object.entries(answers).sort(([a], [b]) => a.localeCompare(b))]))
          .digest('hex') : undefined
        let entry: ResponseEntry | undefined
        let previous = row.document
        let current = form
        for (let attempt = 0; attempt <= 4; attempt += 1) {
          // Check for a replay before checking the active revision, including after a competing write.
          const existing = submissionId && current.responses.find(response => response.id === submissionId)
          if (existing) {
            if (existing.submissionFingerprint === fingerprint) return send(res, 200, {})
            return send(res, 409, { message: 'Your earlier response was already submitted. Reload the form to send a new response.' })
          }
          const active = current.publication
          if (!active) return send(res, current.wasPublished ? 410 : 404, current.wasPublished ? closed : missing)
          if (active.revision !== revision) return send(res, 409, changed)
          if (attempt === 4) break
          if (!entry) {
            const errors = answerErrors(active.draft, answers)
            if (Object.keys(errors).length) return send(res, 422, { message: 'Check the highlighted answers.', errors })
            const now = Date.now()
            const resetAt = now - now % submissionWindow + submissionWindow
            const clientKey = submissionClientKey(req, id, resetAt, configuration.useVercelClientIp)
            if (!await store.reserveSubmission(id, clientKey, now, resetAt, submissionLimit)) {
              res.setHeader('Retry-After', Math.max(1, Math.ceil((resetAt - Date.now()) / 1000)).toString())
              return send(res, 429, { message: 'Too many responses were sent from your network. Wait a minute and try again.' })
            }
            entry = {
              id: submissionId ?? randomUUID(),
              createdAt: new Date().toISOString(),
              submissionFingerprint: fingerprint,
              answers: active.draft.questions.map(question => {
                const value = answers[question.id]
                return { label: question.label, value: typeof value === 'string' ? value.trim() : value ?? '' }
              }),
            }
          }
          if (await store.replace({ ...current, responses: [entry, ...current.responses] }, previous)) return send(res, 201, {})
          const latest = await store.find(id)
          if (!latest) return send(res, 404, missing)
          previous = latest.document
          current = JSON.parse(previous) as Form
        }
        return send(res, 409, { message: 'The form is busy. Try submitting again.' })
      }
    }

    if (resource === 'forms' && owner) {
      if (method === 'GET' && !action) return send(res, 200, form)
      const saving = method === 'PUT' && !action
      const publishing = method === 'POST' && action === 'publish'
      const unpublishing = method === 'POST' && action === 'unpublish'
      const version = form.updatedAt
      const expectedVersion = req.headers['x-form-version']
      const stale = expectedVersion && expectedVersion !== version
      if (saving || publishing) {
        const input = draftSchema.safeParse(await json(req))
        if (!input.success) return send(res, 400, { message: 'Check the draft and try again.' })
        if (saving && JSON.stringify(input.data) === JSON.stringify(form.draft)) return send(res, 200, form)
        if (stale) return send(res, 409, draftChanged)
        form.draft = input.data
        if (publishing) {
          const errors = publicationErrors(form.draft)
          if (Object.keys(errors).length) return send(res, 422, { message: 'Check the highlighted fields.', errors })
          const draft = {
            title: form.draft.title.trim(),
            description: form.draft.description.trim(),
            questions: form.draft.questions.map(question => ({
              ...question, label: question.label.trim(), options: question.options.map(option => option.trim()),
            })),
            thankYou: form.draft.thankYou,
          }
          form.publication = { revision: randomUUID(), draft }
          form.wasPublished = true
        }
      } else if (unpublishing) {
        if (stale) return send(res, 409, draftChanged)
        form.publication = null
      } else {
        return send(res, 405, { message: 'This action is unavailable.' })
      }

      form.updatedAt = new Date(Math.max(Date.now(), Date.parse(version) + 1)).toISOString()
      // A response can arrive during a draft write without changing the owner’s version.
      let previous = row.document
      for (let attempt = 0; attempt < 4; attempt += 1) {
        if (await store.replace(form, previous)) return send(res, 200, form)
        const latest = await store.find(id)
        if (!latest) return send(res, 404, missing)
        const current = JSON.parse(latest.document) as Form
        if (current.updatedAt !== version) return send(res, 409, draftChanged)
        form.responses = current.responses
        previous = latest.document
      }
      return send(res, 409, { message: 'This form is busy. Try again.' })
    }
    send(res, 405, { message: 'This action is unavailable.' })
  }

  return (req: Request, res: ServerResponse) => {
    return handle(req, res).catch(error => {
      console.error('Shorty API:', error)
      if (!res.headersSent && !res.destroyed) send(res, 500, { message: 'Something went wrong. Try again.' })
    })
  }
}
