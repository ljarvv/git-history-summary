#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { summarize } from './src/history.js'
import { render } from './src/render.js'

const help = `Usage: git-history-summary [path] [options]

Summarize the history reachable from HEAD in a local Git repository.
Dates use the committer's timestamp in UTC. Output goes to stdout.

  -b, --branch NAME   Select a local branch without switching branches
  -f, --format TYPE   text (default), markdown or json
      --no-merges     Exclude merge commits but keep merged work
      --counts-only   Omit all dates and the monthly breakdown
  -h, --help          Show this help

Requires Node.js 22+ and Git 2.45+. No network or credentials needed.`

function main() {
  let parsed
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        branch: { type: 'string', short: 'b' },
        format: { type: 'string', short: 'f', default: 'text' },
        'no-merges': { type: 'boolean' },
        'counts-only': { type: 'boolean' },
        help: { type: 'boolean', short: 'h' }
      }
    })
  } catch {
    throw new Error('Invalid options. Run git-history-summary --help for usage.')
  }
  const { values, positionals } = parsed
  if (values.help) return console.log(help)
  if (positionals.length > 1 || !['text', 'markdown', 'json'].includes(values.format)) {
    throw new Error('Expected one optional path and a supported format. See --help.')
  }
  return summarize({
    cwd: positionals[0] ?? '.', branch: values.branch, excludeMerges: values['no-merges']
  }).then(report => console.log(render(report, values.format, values['counts-only'])))
}

try {
  await main()
} catch (error) {
  console.error('git-history-summary: ' + error.message)
  process.exitCode = 1
}
