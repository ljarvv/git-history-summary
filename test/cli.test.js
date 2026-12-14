import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { execFileSync, spawnSync } from 'node:child_process'
import { aggregate } from '../src/history.js'
import { render } from '../src/render.js'

const cli = fileURLToPath(new URL('../cli.js', import.meta.url))
const identity = {
  GIT_AUTHOR_NAME: 'Private Name', GIT_COMMITTER_NAME: 'Private Name',
  GIT_AUTHOR_EMAIL: 'hidden@example.invalid', GIT_COMMITTER_EMAIL: 'hidden@example.invalid'
}

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'private sandbox-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const repo = join(root, 'secret project')
  const git = (...args) => execFileSync('git', args, {
    cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, ...identity, GIT_CONFIG_GLOBAL: join(root, 'empty-config'),
      GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_DATE: '2024-01-01T12:00:00Z',
      GIT_COMMITTER_DATE: '2024-01-01T12:00:00Z' }
  }).trim()
  git('init', '-b', 'main', repo)
  const run = (...args) => git('-C', repo, ...args)
  const commit = () => run('commit', '--allow-empty', '-m', 'secret message')
  return { root, repo, git, run, commit }
}

function invoke(...args) {
  const result = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' })
  assert.doesNotMatch(result.stdout + result.stderr, /secret|private name|hidden@|private sandbox|[a-f0-9]{40}/i)
  return result
}

function success(...args) {
  const result = invoke(...args)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stderr, '')
  return result.stdout
}

const report = (...args) => JSON.parse(success(...args, '-f', 'json'))

test('unborn HEAD returns a useful empty report', t => {
  const { repo } = fixture(t)
  assert.deepEqual(report(repo), { shallow: false, includesMerges: true, commits: 0,
    first: null, last: null, spanMonths: 0, activeMonths: 0, months: [] })
  assert.match(success(repo), /No commits/)
})

test('only UTC dates and counts survive, even with verbose Git settings', t => {
  const { repo, run, commit } = fixture(t)
  writeFileSync(join(repo, 'secret.txt'), 'secret source')
  run('add', 'secret.txt')
  commit()
  run('remote', 'add', 'origin', 'https://secret.example.invalid/secret.git')
  run('config', 'log.showSignature', 'true')
  run('config', 'format.pretty', 'fuller')
  const before = run('status', '--porcelain')
  assert.equal(report(repo).first, '2024-01-01')
  assert.match(success(repo, '-f', 'markdown'), /\| 2024-01 \| 1 \|/)
  assert.match(success(repo), /2024-01  1  #+/)
  assert.equal(run('status', '--porcelain'), before)
})

test('month gaps, nonchronological input, UTC offsets and year boundaries', async () => {
  const times = ['2024-03-01T00:30:00+01:00', '2023-12-31T23:30:00Z', '2024-02-01T12:00:00Z']
  const data = await aggregate(times.map(date => String(Date.parse(date) / 1000)))
  assert.deepEqual(data, { commits: 3, first: '2023-12-31', last: '2024-02-29',
    activeMonths: 2, spanMonths: 3, months: [
      { month: '2023-12', commits: 1 }, { month: '2024-01', commits: 0 },
      { month: '2024-02', commits: 2 }
    ] })
  assert.match(render(data, 'text', false), /2024-01  0\n/)
})

test('named branch selection, merges and detached HEAD never switch branches', t => {
  const { repo, run, commit } = fixture(t)
  commit()
  run('switch', '-c', 'secret-branch')
  commit()
  run('switch', 'main')
  assert.equal(report(repo).commits, 1)
  assert.equal(report(repo, '--branch', 'secret-branch').commits, 2)
  assert.equal(run('branch', '--show-current'), 'main')
  run('merge', '--no-ff', 'secret-branch', '-m', 'secret merge')
  assert.equal(report(repo).commits, 3)
  assert.equal(report(repo, '--no-merges').commits, 2)
  run('switch', '--detach', 'HEAD~1')
  assert.equal(report(repo).commits, 1)
})

test('shallow copies warn and count only available history', t => {
  const { root, repo, git, commit } = fixture(t)
  commit()
  commit()
  const copy = join(root, 'shallow')
  git('clone', '--depth=1', pathToFileURL(repo).href, copy)
  assert.equal(report(copy).shallow, true)
  assert.equal(report(copy).commits, 1)
  assert.match(success(copy, '--counts-only'), /shallow repository/)
})

test('counts-only hides all dates in every format', t => {
  const { repo, commit } = fixture(t)
  commit()
  for (const format of ['text', 'markdown', 'json']) {
    assert.doesNotMatch(success(repo, '--counts-only', '-f', format), /2024|\bfirst\b|\blast\b/)
  }
  assert.deepEqual(report(repo, '--counts-only'), {
    commits: 1, activeMonths: 1, spanMonths: 1, includesMerges: true, shallow: false
  })
})

test('invalid paths, formats and revision expressions fail without leaking inputs', t => {
  const { root, repo, commit } = fixture(t)
  commit()
  for (const args of [[root], [repo, '-b', 'secret-unknown'], [repo, '-b', 'main~1'],
    [repo, '--secret'], [repo, '-f', 'secret'], [repo, repo], [join(root, 'secret-missing')]]) {
    const result = invoke(...args)
    assert.equal(result.status, 1)
    assert.equal(result.stdout, '')
    assert.match(result.stderr, /^git-history-summary:/)
  }
})

test('malformed metadata never becomes report content', async () => {
  await assert.rejects(aggregate(['1234', 'secret']), /invalid commit timestamp/)
})

test('help works outside a repository', () => {
  assert.match(success('--help'), /--counts-only/)
})
