# Git History Summary

How far back does this checkout go? Get a month-by-month picture of a local Git repository without putting code, filenames, commit messages or contributor identities in the report.

**Runs offline** · **No npm dependencies** · **Text, Markdown and JSON**

```text
Git history summary

Commits          48
Active months    4 of 5
Merge commits    included
Dates (UTC)      2025-11-03 to 2026-03-28

2025-11   8  ########
2025-12   4  ####
2026-01   0
2026-02  24  ########################
2026-03  12  ############
```

In this fictional example January has zero commits. If you just moved Git hosts, compare the old and new copies on the same branch. A gap is a reason to check the migration. On its own it cannot tell you whether work stopped or history was lost.

## Try it in a minute

You need **Git 2.45+** and **Node.js 22+** on your path. Clone the tool and run it against its own repository.

```sh
git clone https://github.com/ljarvv/git-history-summary.git
cd git-history-summary
node cli.js
```

To inspect another local project, pass its folder. Quote paths with spaces.

```sh
node cli.js "../my project"
node cli.js "../my project" --branch main --no-merges
node cli.js "../my project" --format markdown > report.md
node cli.js "../my project" --format json --counts-only
```

The shell's `>` operator replaces an existing file. Pick a new filename if you need to keep an earlier report.

### Optional installation

From the cloned tool directory, run `npm install -g .` to put `git-history-summary` on your path. You can then run `git history-summary` inside a project. Keep the checkout in place while linked. Remove the command with `npm uninstall -g git-history-summary`.

## Options

| Option | Effect |
| --- | --- |
| `[path]` | Read this repository. Defaults to the current directory. |
| `-b, --branch NAME` | Read a local branch without switching to it. Defaults to HEAD, including detached HEAD. |
| `--no-merges` | Skip the merge commits themselves. Keep commits brought in by merges. |
| `-f, --format TYPE` | Choose `text` (default), `markdown` or `json`. |
| `--counts-only` | Omit all dates and the monthly timeline. Keep totals and coverage flags. |
| `-h, --help` | Show usage. |

## Reading the report

- **Commits** counts each reachable commit once across all parents of the selected tip. Unmerged branches and working files are outside that history.
- **Dates** are the earliest and latest committer dates in UTC. Rebases can change them. Active months contain at least one counted commit. The span includes both endpoint months and quiet months between them. Text bars scale to the busiest month.
- **Shallow copies** show a warning, or `"shallow": true` in JSON. Other missing history, including a previous migration or a squash, may be undetectable. An unborn branch reports zero commits. Git read errors stop the report with a nonzero exit code.
- **Scope** is the local history you have. Counts cannot establish project age, productivity, ownership, eligibility or licensing value.

## Privacy

The CLI asks Git for timestamps using `git rev-list`, streams them into monthly counts and writes the result to standard output. It disables Git transports and lazy fetches during inspection. There is no telemetry, upload, account or API token. Use trusted local repositories and Git installations.

Even aggregate numbers can reveal work patterns. Review a report before sharing it. Use `--counts-only` to leave out the timeline.

## Contributing

Run `npm test` from the project root. Tests use temporary repositories with fictional identities. For a bug report, include your Git and Node versions and a minimal synthetic example. Please keep real repository paths, logs and company data private.

## Background

I built this tool for [AI Data Sale](https://aidatasale.com/) so teams can describe their engineering history before sharing files. The [software records guide](https://aidatasale.com/industries/software/) covers how Git history, support tickets and incident notes differ. I run the directory and may earn fees from buyer referrals. The tool works independently of aidatasale.com.

[MIT license](LICENSE)
