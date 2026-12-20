import postgres from 'postgres'
import type { FormStore, StoredForm } from './store.js'

export function postgresStore(database: string): FormStore {
  const sql = postgres(database, { max: 1, prepare: false, idle_timeout: 20, connect_timeout: 10 })
  let initialization: Promise<void> | undefined
  let nextQuotaCleanup = 0

  function ready() {
    initialization ??= sql.begin(async transaction => {
      await transaction`SELECT pg_advisory_xact_lock(1736205581)`
      await transaction`CREATE TABLE IF NOT EXISTS fieldwork_forms (
        id text PRIMARY KEY, owner text NOT NULL, document text NOT NULL
      )`
      await transaction`CREATE INDEX IF NOT EXISTS fieldwork_forms_owner_idx ON fieldwork_forms (owner)`
      await transaction`CREATE TABLE IF NOT EXISTS fieldwork_sessions (
        token text PRIMARY KEY, owner text NOT NULL, expires_at bigint NOT NULL
      )`
      await transaction`CREATE TABLE IF NOT EXISTS fieldwork_submission_limits (
        form_id text NOT NULL, client_key text NOT NULL, reset_at bigint NOT NULL, attempts integer NOT NULL,
        PRIMARY KEY (form_id, client_key, reset_at)
      )`
      await transaction`CREATE INDEX IF NOT EXISTS fieldwork_submission_limits_reset_idx ON fieldwork_submission_limits (reset_at)`
    }).then(() => undefined).catch(error => {
      initialization = undefined
      throw error
    })
    return initialization
  }

  return {
    async list(owner) {
      await ready()
      const rows = await sql<{ document: string }[]>`SELECT document FROM fieldwork_forms WHERE owner = ${owner}`
      return rows.map(row => row.document)
    },
    async find(id) {
      await ready()
      const rows = await sql<StoredForm[]>`SELECT owner, document FROM fieldwork_forms WHERE id = ${id}`
      return rows[0]
    },
    async insert(owner, form) {
      await ready()
      await sql`INSERT INTO fieldwork_forms (id, owner, document) VALUES (${form.id}, ${owner}, ${JSON.stringify(form)})`
    },
    async remove(owner, id) {
      await ready()
      const result = await sql`DELETE FROM fieldwork_forms WHERE id = ${id} AND owner = ${owner}`
      return result.count === 1
    },
    async replace(form, previous) {
      await ready()
      const result = await sql`UPDATE fieldwork_forms SET document = ${JSON.stringify(form)}
        WHERE id = ${form.id} AND document = ${previous}`
      return result.count === 1
    },
    async reserveSubmission(formId, clientKey, now, resetAt, limit) {
      await ready()
      if (now >= nextQuotaCleanup) {
        nextQuotaCleanup = now + 60_000
        await sql`DELETE FROM fieldwork_submission_limits WHERE reset_at <= ${now}`
      }
      const result = await sql`INSERT INTO fieldwork_submission_limits (form_id, client_key, reset_at, attempts)
        VALUES (${formId}, ${clientKey}, ${resetAt}, 1)
        ON CONFLICT (form_id, client_key, reset_at) DO UPDATE SET attempts = fieldwork_submission_limits.attempts + 1
        WHERE fieldwork_submission_limits.attempts < ${limit}`
      return result.count === 1
    },
    async ownerForSession(token) {
      await ready()
      const rows = await sql<{ owner: string }[]>`SELECT owner FROM fieldwork_sessions
        WHERE token = ${token} AND expires_at > ${Date.now()}`
      return rows[0]?.owner ?? null
    },
    async addSession(token, owner, expiresAt) {
      await ready()
      await sql`DELETE FROM fieldwork_sessions WHERE expires_at <= ${Date.now()}`
      await sql`INSERT INTO fieldwork_sessions (token, owner, expires_at) VALUES (${token}, ${owner}, ${expiresAt})`
    },
    async removeSession(token) {
      await ready()
      await sql`DELETE FROM fieldwork_sessions WHERE token = ${token}`
    },
  }
}
