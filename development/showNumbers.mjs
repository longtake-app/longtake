/**
 * How often Longtake was downloaded, and what was pressed on the website, where: `npm run numbers`.
 * Which pages are read, and from which countries, stands in Cloudflare Web Analytics.
 */
import { execFileSync } from 'node:child_process'

import { askDatabase } from './wrangler.mjs'

const RELEASES = 'repos/longtake-app/longtake/releases?per_page=100'
const MOST_COUNTRIES = 10
const place = process.argv.includes('--local') ? '--local' : '--remote'
const nameOf = (country) => {
  const isKnown = /^[A-Z]{2}$/.test(country)
  return isKnown ? new Intl.DisplayNames('en', { type: 'region' }).of(country) : 'not known'
}

function sumsOf(rows, column) {
  const sums = new Map()
  for (const row of rows) sums.set(row[column], (sums.get(row[column]) ?? 0) + row.count)
  return [...sums].sort(([, one], [, other]) => other - one)
}
function show(title, rows) {
  console.log(`\n${title}`)
  if (rows.length === 0) console.log('  nothing yet')
  for (const [name, count] of rows) console.log(`  ${String(count).padStart(6)}  ${name}`)
}

const said = execFileSync('gh', ['api', RELEASES], { encoding: 'utf8' })
const installers = JSON.parse(said).flatMap(({ tag_name: version, assets }) =>
  assets
    .filter(({ name }) => name.endsWith('-setup.exe'))
    .map(({ download_count: count }) => [version, count]),
)
const all = installers.reduce((sum, [, count]) => sum + count, 0)
show(`Installers fetched from GitHub, ${all} in all, by people, scanners and updates`, installers)

const presses = askDatabase(place, '--command', 'SELECT * FROM presses ORDER BY day')
show('Pressed on the website', sumsOf(presses, 'what'))
const countries = sumsOf(presses, 'country').slice(0, MOST_COUNTRIES)
show(
  'Pressed from',
  countries.map(([country, count]) => [nameOf(country), count]),
)
show(
  'By day',
  sumsOf(presses, 'day')
    .sort(([one], [other]) => other.localeCompare(one))
    .slice(0, 14),
)
