import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'

// Keep the caller's Git environment from selecting a different repository.
// Disallow transports, including on-demand downloads from partial clones.
function gitOptions(cwd) {
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([key]) => !/^GIT_/i.test(key)))
  Object.assign(env, {
    GIT_ALLOW_PROTOCOL: '', GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0',
    GIT_OPTIONAL_LOCKS: '0', GIT_NO_REPLACE_OBJECTS: '1'
  })
  return { cwd, env, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }
}

// Git diagnostics can include filenames, private remotes and identities.
function probe(options, ...args) {
  const result = spawnSync('git', args, { ...options, encoding: 'utf8' })
  if (result.error || result.status === null) {
    throw new Error('Could not start Git. Check your installation and the directory path.')
  }
  return { status: result.status, text: result.stdout.trim() }
}

function resolveTip(options, branch) {
  let ref = 'HEAD'
  if (branch !== undefined) {
    ref = 'refs/heads/' + branch
    if (!branch || probe(options, 'check-ref-format', ref).status !== 0) {
      throw new Error('Specify a valid local branch name.')
    }
  }
  const tip = probe(options, 'rev-parse', '--verify', '--quiet', '--end-of-options', ref + '^{commit}')
  if (tip.status === 0 && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(tip.text)) return tip.text
  if (branch !== undefined) throw new Error('Local branch unavailable. Check its name and history.')
  // An unborn HEAD is normal in a new repository. A broken ref is an error.
  const head = probe(options, 'symbolic-ref', '--quiet', 'HEAD')
  if (head.status === 0 && head.text.startsWith('refs/heads/') &&
      probe(options, 'show-ref', '--exists', head.text).status === 2) return null
  throw new Error('Cannot resolve HEAD. Check repository integrity and Git version.')
}

async function* timestamps(options, tip, excludeMerges) {
  const args = ['rev-list', '--no-commit-header', '--format=%ct']
  if (excludeMerges) args.push('--no-merges')
  args.push(tip, '--')
  const child = spawn('git', args, options)
  const completion = once(child, 'close').catch(() => [1])
  try {
    const lines = createInterface({ input: child.stdout, crlfDelay: Infinity })
    for await (const line of lines) yield line
    const [code] = await completion
    if (code !== 0) throw new Error('Git could not read the full local history.')
  } finally {
    if (child.exitCode === null) child.kill()
  }
}

export async function aggregate(lines) {
  const counts = new Map()
  let first = null, last = null, commits = 0
  for await (const line of lines) {
    const date = new Date(Number(line) * 1000)
    if (!/^\d+$/.test(line) || !Number.isFinite(date.getTime()) || date.getUTCFullYear() > 9999) {
      throw new Error('Git returned an invalid commit timestamp.')
    }
    const day = date.toISOString().slice(0, 10)
    const month = day.slice(0, 7)
    if (!first || day < first) first = day
    if (!last || day > last) last = day
    commits++
    counts.set(month, (counts.get(month) ?? 0) + 1)
  }

  // Include quiet months so gaps remain visible after a migration.
  const index = day => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1
  const spanMonths = commits ? index(last) - index(first) + 1 : 0
  const months = Array.from({ length: spanMonths }, (_, offset) => {
    const n = index(first) + offset
    const month = Math.floor(n / 12) + '-' + String(n % 12 + 1).padStart(2, '0')
    return { month, commits: counts.get(month) ?? 0 }
  })
  return { commits, first, last, spanMonths, activeMonths: counts.size, months }
}

export async function summarize({ cwd, branch, excludeMerges = false }) {
  const options = gitOptions(cwd)
  const shallow = probe(options, 'rev-parse', '--is-shallow-repository')
  if (shallow.status !== 0 || !['true', 'false'].includes(shallow.text)) {
    throw new Error('Choose a readable local Git repository.')
  }
  const tip = resolveTip(options, branch)
  const stats = await aggregate(tip ? timestamps(options, tip, excludeMerges) : [])
  return { shallow: shallow.text === 'true', includesMerges: !excludeMerges, ...stats }
}
