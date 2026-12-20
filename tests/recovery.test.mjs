import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createServer } from 'vite'

test('submission replays and draft conflicts preserve the committed version', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'shorty-recovery-'))
  const previousDataDir = process.env.FIELDWORK_DATA_DIR
  process.env.FIELDWORK_DATA_DIR = dataDir
  let server
  t.after(async () => {
    await server?.close()
    if (previousDataDir === undefined) delete process.env.FIELDWORK_DATA_DIR
    else process.env.FIELDWORK_DATA_DIR = previousDataDir
    await rm(dataDir, { recursive: true, force: true })
  })
  server = await createServer({
    server: { host: '127.0.0.1', port: 0, hmr: false },
    optimizeDeps: { noDiscovery: true, include: [] },
    clearScreen: false,
  })
  await server.listen()
  const origin = `http://127.0.0.1:${server.httpServer.address().port}/api`
  const send = (path, data, method = 'POST', headers = {}) => fetch(origin + path, {
    method, headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(data),
  })
  const login = await send('/session', { email: 'demo@fieldwork.example', password: 'fieldwork-demo' })
  assert.equal(login.status, 200)
  const owner = { Cookie: login.headers.get('Set-Cookie').split(';')[0] }
  const [form] = await (await fetch(origin + '/forms', { headers: owner })).json()
  const ownerPath = '/forms/' + form.id
  const publicPath = '/public/' + form.id
  const published = await (await send(ownerPath + '/publish', form.draft, 'POST', owner)).json()
  const question = form.draft.questions[0].id
  const submission = { revision: published.publication.revision, submissionId: randomUUID(), answers: { [question]: 'Very useful' } }

  const attempts = await Promise.all([send(publicPath, submission), send(publicPath, submission)])
  assert.deepEqual(attempts.map(response => response.status).sort(), [200, 201])
  const changedReplay = await send(publicPath, { ...submission, answers: { [question]: 'Not useful' } })
  assert.equal(changedReplay.status, 409)

  const savedDraft = { ...form.draft, title: 'Saved in tab one' }
  const version = { ...owner, 'X-Form-Version': published.updatedAt }
  const saved = await send(ownerPath, savedDraft, 'PUT', version)
  assert.equal(saved.status, 200)
  const conflict = await send(ownerPath, { ...form.draft, description: 'Edited in tab two' }, 'PUT', version)
  assert.equal(conflict.status, 409)
  assert.equal((await conflict.json()).code, 'draft_conflict')

  assert.equal((await send(ownerPath + '/unpublish', undefined, 'POST', owner)).status, 200)
  assert.equal((await send(publicPath, submission)).status, 200)
  assert.equal((await send(publicPath, { ...submission, submissionId: randomUUID() })).status, 410)
  const current = await (await fetch(origin + ownerPath, { headers: owner })).json()
  assert.deepEqual(current.draft, savedDraft)
  assert.equal(current.responses.length, 1)
})
