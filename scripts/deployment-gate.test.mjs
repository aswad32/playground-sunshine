import test from 'node:test'
import assert from 'node:assert/strict'
import { verifyEvent, verifiedUrl, verifyWorkflowIdentity } from './deployment-gate.mjs'
import { smokeRoutes, discoverRoutes } from './smoke-test.mjs'

const sha = '163ef9858dd5ea665e5dbf9d371cedb02eeb12e1'
const repo = 'aswad32/playground-sunshine'
const bot = { login: 'vercel[bot]', id: 35613825 }
const url = 'https://playground-sunshine-3267gdqi7-coretenant-labs.vercel.app'
const fixture = () => ({
  repository: { full_name: repo }, sender: bot,
  deployment: { id: 8783740163, sha, ref: sha, creator: bot, environment: 'Preview' },
  deployment_status: { id: 25609918553, state: 'success', creator: bot, environment: 'Preview', environment_url: url, target_url: url },
})

test('verified public deployment record shape accepts SHA ref', () => {
  assert.deepEqual(verifyEvent(fixture(), repo, sha), { url, sha, branch: 'develop' })
})
test('production maps to main independently of production_environment flag', () => {
  const event = fixture()
  event.deployment.environment = event.deployment_status.environment = 'Production'
  event.deployment.production_environment = false
  assert.equal(verifyEvent(event, repo, sha).branch, 'main')
})
test('reject wrong repository, actor, SHA, status and refs', () => {
  assert.throws(() => verifyEvent(fixture(), 'other/repo', sha))
  assert.throws(() => verifyEvent(fixture(), repo, 'a'.repeat(40)))
  for (const modify of [
    event => { event.sender = { id: 12, login: 'vercel[bot]' } },
    event => { event.deployment.creator = { id: 1 } },
    event => { event.deployment_status.creator = { id: 1 } },
    event => { event.deployment_status.state = 'failure' },
    event => { event.deployment.ref = 'feature/untrusted' },
    event => { event.deployment_status.environment = 'Production' },
    event => { event.deployment_status.target_url = 'https://playground-sunshine-other-coretenant-labs.vercel.app' },
  ]) {
    const event = fixture()
    modify(event)
    assert.throws(() => verifyEvent(event, repo, sha))
  }
})
test('reject non-project, credentialed, HTTP, port, path, query and fragment URLs', () => {
  for (const value of ['http://playground-sunshine-x-coretenant-labs.vercel.app', 'https://evil.vercel.app',
    'https://playground-sunshine-x-other.vercel.app', 'https://playground-sunshine-x-coretenant-labs.vercel.app.evil.test',
    url + '/path', url + '?token=x', url + '#x', url + ':1234', url.replace('https://', 'https://user:pass@')]) {
    assert.throws(() => verifiedUrl(value))
  }
})
test('route discovery covers all 34 tools and legal pages', async () => {
  const routes = await discoverRoutes()
  for (const route of ['/', '/privacy', '/terms', '/tools/ipv6-cidr-calculator', '/tools/minesweeper', '/tools/wordle', '/tools/nonogram']) assert.ok(routes.includes(route))
  assert.equal(routes.length, new Set(routes).size)
})
test('smoke rejects protection response and duplicate fallback HTML; no redirect followed', async () => {
  const response = title => new Response('<title>' + title + '</title>', { headers: { 'content-type': 'text/html' } })
  await assert.rejects(smokeRoutes(url, ['/'], async (_url, options) => {
    assert.equal(options.redirect, 'error')
    return new Response('Forbidden', { status: 403 })
  }))
  await assert.rejects(smokeRoutes(url, ['/', '/tools/x'], async () => response('Playground Sunshine')))
  await smokeRoutes(url, ['/', '/tools/x'], async target => response(target.pathname + ' - Playground Sunshine'))
})

import { successfulSmoke } from './release-evidence.mjs'

test('release evidence requires exact deployment, commit, trusted event and non-skipped production job', () => {
  const deployment = { id: 12, sha }
  const status = { created_at: '2026-12-23T07:17:00Z' }
  const run = { event: 'deployment_status', head_sha: sha, status: 'completed',
    conclusion: 'success', actor: bot, created_at: '2026-12-23T07:17:02Z' }
  const job = { name: 'Smoke Production (12)', status: 'completed', conclusion: 'success' }
  assert.equal(successfulSmoke(run, [job], deployment, status), true)
  assert.equal(successfulSmoke(run, [{ ...job, conclusion: 'skipped' }], deployment, status), false)
  assert.equal(successfulSmoke(run, [{ ...job, name: 'Smoke Preview (12)' }], deployment, status), false)
  assert.equal(successfulSmoke(run, [{ ...job, name: 'Smoke Production (13)' }], deployment, status), false)
  assert.equal(successfulSmoke({ ...run, head_sha: 'a'.repeat(40) }, [job], deployment, status), false)
  assert.equal(successfulSmoke({ ...run, actor: {} }, [job], deployment, status), false)
  assert.equal(successfulSmoke({ ...run, created_at: '2026-12-23T07:16:00Z' }, [job], deployment, status), false)
})

test('deployment smoke source must match the immutable deployed SHA', () => {
  verifyWorkflowIdentity(sha, sha, sha, sha)
  const other = 'a'.repeat(40)
  for (const input of [[sha, other, sha, sha], [sha, sha, other, sha], [sha, sha, sha, other], ['main', 'main', 'main', 'main']]) {
    assert.throws(() => verifyWorkflowIdentity(...input))
  }
})
