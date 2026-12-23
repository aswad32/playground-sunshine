import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { smokeRoutes } from './smoke-test.mjs'

const REPOSITORY = 'aswad32/playground-sunshine'
const BOT_ID = 35613825
const isBot = actor => actor?.id === BOT_ID && actor?.login === 'vercel[bot]'
const isSha = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value)
const isId = value => Number.isSafeInteger(value) && value > 0

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

export function verifiedUrl(value) {
  let url
  try { url = new URL(value) } catch { throw new Error('Missing or invalid deployment URL') }
  assert(url.protocol === 'https:' && !url.username && !url.password && !url.port &&
    !url.search && !url.hash && url.pathname === '/' &&
    /^playground-sunshine-[a-z0-9]+-coretenant-labs\.vercel\.app$/.test(url.hostname),
    'Deployment URL does not match the HTTPS project/scope deployment hostname')
  return url.origin
}

export function verifyEvent(event, repository, sha) {
  assert(repository === REPOSITORY && event.repository?.full_name === REPOSITORY && isBot(event.sender), 'Untrusted deployment event source')
  const deployment = event.deployment
  const status = event.deployment_status
  assert(isId(deployment?.id) && isSha(deployment?.sha) && isBot(deployment?.creator), 'Untrusted deployment identity')
  assert(['Preview', 'Production'].includes(deployment.environment), 'Unexpected deployment environment')
  const branch = deployment.environment === 'Production' ? 'main' : 'develop'
  assert(deployment.ref === deployment.sha || deployment.ref === branch || deployment.ref === `refs/heads/${branch}`, 'Unexpected deployment ref')
  assert(isId(status?.id) && status.state === 'success' && isBot(status.creator) && status.environment === deployment.environment, 'Deployment does not have a trusted successful status')
  const url = verifiedUrl(status.environment_url)
  assert(verifiedUrl(status.target_url) === url, 'Mismatched deployment status URLs')
  assert(sha === deployment.sha, 'Deployment SHA differs from workflow SHA')
  return { url, sha, branch }
}

export function verifyWorkflowIdentity(deploymentSha, eventSha, workflowSha, checkedOutSha) {
  assert(isSha(deploymentSha) && deploymentSha === eventSha &&
    deploymentSha === workflowSha && deploymentSha === checkedOutSha,
    'Deployment, event, workflow source and checkout must match the same immutable SHA')
}

function checkedOutOnBranch(sha, branch) {
  assert(isSha(sha) && ['develop', 'main'].includes(branch), 'Invalid branch/SHA')
  execFileSync('git', ['merge-base', '--is-ancestor', sha, `origin/${branch}`], { stdio: 'ignore' })
}

async function main() {
  const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'))
  const deployment = verifyEvent(event, process.env.GITHUB_REPOSITORY, process.env.GITHUB_SHA)
  const checkedOutSha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  verifyWorkflowIdentity(deployment.sha, process.env.GITHUB_SHA, process.env.GITHUB_WORKFLOW_SHA, checkedOutSha)
  checkedOutOnBranch(deployment.sha, deployment.branch)
  // Read the deployed commit's route names as data without executing its code.
  const files = execFileSync('git', ['ls-tree', '-r', '--name-only', deployment.sha, 'app/pages/tools/'], { encoding: 'utf8' }).trim().split('\n')
  const routes = files.filter(path => /^app\/pages\/tools\/[a-z0-9-]+\.vue$/.test(path))
    .map(path => '/' + path.replace(/^app\/pages\//, '').replace(/\.vue$/, ''))
  assert(routes.length > 0, 'No tool routes found at deployment SHA')
  await smokeRoutes(deployment.url, ['/', '/privacy', '/terms', ...routes])
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1 })
}
