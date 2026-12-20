import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { Plugin, PreviewServer, ViteDevServer } from 'vite'
import { demoEmail, demoPassword, workshopDraft } from '../src/model'
import { createHandler, newForm } from './handler'
import type { FormStore } from './store'

export function localForms(): Plugin {
  function install(server: ViteDevServer | PreviewServer) {
    const dataDir = process.env.FIELDWORK_DATA_DIR || join(process.cwd(), '.data')
    mkdirSync(dataDir, { recursive: true })
    const db = new DatabaseSync(join(dataDir, 'fieldwork.sqlite'))
    db.exec('BEGIN IMMEDIATE')
    try {
      const initialized = db.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'forms'").get()
      db.exec(`
        CREATE TABLE IF NOT EXISTS forms (id TEXT PRIMARY KEY, owner TEXT NOT NULL, document TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, owner TEXT NOT NULL, expires_at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS submission_limits (
          form_id TEXT NOT NULL, client_key TEXT NOT NULL, reset_at INTEGER NOT NULL, attempts INTEGER NOT NULL,
          PRIMARY KEY (form_id, client_key, reset_at)
        );
        CREATE INDEX IF NOT EXISTS submission_limits_reset_idx ON submission_limits (reset_at);
      `)
      if (!initialized) {
        const form = newForm(workshopDraft(randomUUID))
        db.prepare('INSERT INTO forms (id, owner, document) VALUES (?, ?, ?)').run(form.id, demoEmail, JSON.stringify(form))
      }
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      db.close()
      throw error
    }
    const list = db.prepare('SELECT document FROM forms WHERE owner = ?')
    const find = db.prepare('SELECT owner, document FROM forms WHERE id = ?')
    const insert = db.prepare('INSERT INTO forms (id, owner, document) VALUES (?, ?, ?)')
    const remove = db.prepare('DELETE FROM forms WHERE id = ? AND owner = ?')
    const replace = db.prepare('UPDATE forms SET document = ? WHERE id = ? AND document = ?')
    const reserve = db.prepare(`INSERT INTO submission_limits (form_id, client_key, reset_at, attempts)
      VALUES (?, ?, ?, 1)
      ON CONFLICT (form_id, client_key, reset_at) DO UPDATE SET attempts = submission_limits.attempts + 1
      WHERE submission_limits.attempts < ?`)
    const pruneQuotas = db.prepare('DELETE FROM submission_limits WHERE reset_at <= ?')
    let nextQuotaCleanup = 0
    const findSession = db.prepare('SELECT owner FROM sessions WHERE token = ? AND expires_at > ?')
    const addSession = db.prepare('INSERT INTO sessions (token, owner, expires_at) VALUES (?, ?, ?)')
    const removeSession = db.prepare('DELETE FROM sessions WHERE token = ?')
    const store: FormStore = {
      async list(owner) { return list.all(owner).map(row => String(row.document)) },
      async find(id) {
        const row = find.get(id)
        if (row) return { owner: String(row.owner), document: String(row.document) }
      },
      async insert(owner, form) { insert.run(form.id, owner, JSON.stringify(form)) },
      async remove(owner, id) { return remove.run(id, owner).changes === 1 },
      async replace(form, previous) { return replace.run(JSON.stringify(form), form.id, previous).changes === 1 },
      async reserveSubmission(formId, clientKey, now, resetAt, limit) {
        if (now >= nextQuotaCleanup) {
          pruneQuotas.run(now)
          nextQuotaCleanup = now + 60_000
        }
        return reserve.run(formId, clientKey, resetAt, limit).changes === 1
      },
      async ownerForSession(token) { return (findSession.get(token, Date.now())?.owner as string | undefined) ?? null },
      async addSession(token, owner, expiresAt) { addSession.run(token, owner, expiresAt) },
      async removeSession(token) { removeSession.run(token) },
    }
    server.httpServer?.once('close', () => db.close())
    server.middlewares.use('/api', createHandler(store, {
      demo: true,
      secureCookies: false,
      accounts: new Map([[demoEmail, demoPassword], ['reviewer@fieldwork.example', demoPassword]]),
    }))
  }
  return { name: 'fieldwork-local-demo', configureServer: install, configurePreviewServer: install }
}
