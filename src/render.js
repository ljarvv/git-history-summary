export function render(report, format, countsOnly) {
  const { months, first, last, ...totals } = report
  const { commits, activeMonths, spanMonths, includesMerges, shallow } = totals
  if (format === 'json') return JSON.stringify(countsOnly ? totals : report, null, 2)

  const md = format === 'markdown'
  const lines = [md ? '# Git history summary' : 'Git history summary', '']
  if (shallow) lines.push((md ? '> ' : '') + 'Warning: shallow repository. Earlier commits may be missing.', '')
  const rows = [
    ['Commits', commits],
    ['Active months', activeMonths + ' of ' + spanMonths],
    ['Merge commits', includesMerges ? 'included' : 'excluded']
  ]
  if (commits && !countsOnly) rows.push(['Dates (UTC)', first + ' to ' + last])
  for (const [label, value] of rows) {
    lines.push(md ? '- **' + label + '**  ' + value : label.padEnd(17) + value)
  }
  if (!commits) lines.push('', 'No commits to report.')
  if (commits && !countsOnly) {
    lines.push('')
    if (md) {
      lines.push('| Month (UTC) | Commits |', '| --- | ---: |')
      for (const row of months) lines.push('| ' + row.month + ' | ' + row.commits + ' |')
    } else {
      const peak = months.reduce((n, row) => Math.max(n, row.commits), 1)
      const width = String(peak).length
      for (const row of months) {
        const bar = '#'.repeat(Math.ceil(24 * row.commits / peak))
        lines.push((row.month + '  ' + String(row.commits).padStart(width) + '  ' + bar).trimEnd())
      }
    }
  }
  return lines.join('\n')
}
