import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { verifyEvent } from './deployment-gate.mjs'

const REPOSITORY = 'aswad32/playground-sunshine'
const trustedBot = actor => actor?.id === 35613825 && actor?.login === 'vercel[bot]'
const isId = value => Number.isSafeInteger(value) && value > 0

export function successfulSmoke(run, jobs, deployment, status) {
  return run.event === 'deployment_status' && run.head_sha === deployment.sha &&
    run.status === 'completed' && run.conclusion === 'success' && trustedBot(run.actor) &&
    Date.parse(run.created_at) >= Date.parse(status.created_at) &&
    jobs.some(job => job.name === `Smoke Production (${deployment.id})` &&
      job.status === 'completed' && job.conclusion === 'success')
}

async function api(path) {
  if (!process.env.GH_TOKEN) throw new Error('GitHub read token required')
  const response = await fetch(`https://api.github.com/repos/${REPOSITORY}/${path}`, {
    headers: { Authorization: `Bearer ${process.env.GH_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`GitHub read-only evidence request failed (${response.status})`)
  return response.json()
}

async function productionEvidence(sha) {
  const deployments = await api(`deployments?sha=${sha}&environment=Production&per_page=100`)
  const latest = deployments.find(d => d.sha === sha && d.environment === 'Production' && trustedBot(d.creator))
  if (!latest || !isId(latest.id)) return false
  const statuses = await api(`deployments/${latest.id}/statuses?per_page=1`)
  const status = statuses[0]
  // Check the latest status and exact trusted deployment URL rather than an older success.
  try {
    verifyEvent({ repository: { full_name: REPOSITORY }, sender: status?.creator,
      deployment: latest, deployment_status: status }, REPOSITORY, sha)
  } catch { return false }

  const { workflow_runs: runs } = await api(`actions/workflows/deployment-smoke.yml/runs?event=deployment_status&head_sha=${sha}&status=completed&per_page=100`)
  const candidates = runs.filter(run => run.head_sha === sha && run.conclusion === 'success' &&
    trustedBot(run.actor) && isId(run.id) && Date.parse(run.created_at) >= Date.parse(status.created_at)).slice(0, 10)
  for (const run of candidates) {
    const { jobs } = await api(`actions/runs/${run.id}/jobs?per_page=100`)
    if (successfulSmoke(run, jobs, latest, status)) return true
  }
  return false
}

async function main() {
  if (process.env.GITHUB_REPOSITORY !== REPOSITORY || !/^refs\/tags\/v\d+\.\d+\.\d+$/.test(process.env.GITHUB_REF)) {
    throw new Error('Release requires a version tag in this repository')
  }
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('Invalid tagged commit')
  execFileSync('git', ['merge-base', '--is-ancestor', sha, 'origin/main'], { stdio: 'ignore' })
  for (let attempt = 1; attempt <= 10; attempt++) {
    if (await productionEvidence(sha)) {
      console.log('Exact tagged main commit has a trusted successful production deployment and smoke check.')
      return
    }
    if (attempt < 10) {
      console.log(`Production smoke not verified (attempt ${attempt}/10); waiting 20 seconds.`)
      await new Promise(resolve => setTimeout(resolve, 20_000))
    }
  }
  throw new Error('Release blocked: no successful production deployment and smoke for exact tagged commit.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1 })
}
