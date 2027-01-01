/** The table of the checks that GitHub shows on the page of a run. Elsewhere nothing is written. */
import { appendFileSync } from 'node:fs'

import { heading, sign } from './releaseNotes.mjs'

const TITLES = {
  page: ['page', 'Interface'],
  program: ['program', 'Program'],
  all: ['checks', 'Everything'],
}
const LONGEST_REPORT = 6000
const COLOURS = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g')

/** What each command looks for, and where its answer says how much it looked at. */
const checks = {
  'npm run lint': { name: 'Code style' },
  'npx tsc --noEmit': { name: 'Types' },
  'npx vite build': { name: 'Build of the interface' },
  'npx vitest run': { name: 'Interface tests', count: /Tests\s+(\d+) passed/, unit: 'tests' },
  'node development/checkLanguages.mjs': {
    name: 'Translations',
    count: /(\d+) languages/,
    unit: 'languages',
  },
  'npx prettier': { name: 'Formatting' },
  'npm audit': { name: 'Vulnerabilities in npm packages' },
  'cargo clippy': { name: 'Code style of the program' },
  'cargo test': { name: 'Program tests', count: /(\d+) passed;/, unit: 'tests' },
  'cargo audit': { name: 'Vulnerabilities in Rust crates' },
}

function rowOf({ command, seconds, said, isPassed }) {
  const known = Object.entries(checks).find(([start]) => command.startsWith(start))?.[1]
  const count = known?.count?.exec(said.replace(COLOURS, ''))?.[1]
  const good = count ? `${count} ${known.unit}, no problems` : 'No problems'
  const facts = isPassed ? good : 'Problems found, see below'
  const name = known?.name ?? `\`${command}\``
  return `| ${sign(isPassed ? 'passed' : 'failed')} | **${name}** | ${facts} | ${seconds} s |`
}

const reportOf = ({ command, said }) =>
  [
    `<details open><summary><code>${command.slice(0, 60)}</code></summary>`,
    `\n\`\`\`text\n${said.replace(COLOURS, '').slice(-LONGEST_REPORT)}\n\`\`\`\n`,
    '</details>',
  ].join('\n')

export function summaryOf(part, results) {
  const [icon, title] = TITLES[part]
  const failed = results.filter(({ isPassed }) => !isPassed)
  const verdict =
    failed.length === 0
      ? `All ${results.length} checks passed.`
      : `${failed.length} of ${results.length} checks failed.`
  return [
    heading(icon, title),
    verdict,
    ['| | Check | Result | Time |', '|---|---|---|---:|', ...results.map(rowOf)].join('\n'),
    ...failed.map(reportOf),
    '',
  ].join('\n\n')
}

export function writeSummary(part, results) {
  const { GITHUB_STEP_SUMMARY: file } = process.env
  if (file) appendFileSync(file, summaryOf(part, results))
}
