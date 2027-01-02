/** The page with the numbers, for the maintainer alone: in no menu, no map and no search. */
import { cpSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { allLanguages, OUTPUT, PROJECT, read, readData, site, write } from './files.mjs'
import { frame, valuesOf, wordsOf } from './pages.mjs'
import { escape, fill } from './template.mjs'

const LANGUAGE = 'th'
const STYLES = ['dashboard', 'charts']
const FLAGS = join(PROJECT, 'node_modules/country-flag-icons/3x2')
const PLACE = 'dashboard/'

/** Visitors come from every country, not only from those of our languages. */
function copyFlags() {
  for (const flag of readdirSync(FLAGS).filter((file) => file.endsWith('.svg'))) {
    cpSync(join(FLAGS, flag), join(OUTPUT, 'flags', flag))
  }
}

export function buildDashboard() {
  copyFlags()
  const words = readData(`website/words/dashboard.${LANGUAGE}.json`)
  const texts = Object.entries(words).map(([name, text]) => [`dashboard.${name}`, escape(text)])
  const names = Object.entries(allLanguages).map(([code, { name }]) => [code, name])
  const data = { words, languages: Object.fromEntries(names), repository: site.repository }
  const values = {
    ...valuesOf(LANGUAGE, PLACE, wordsOf(LANGUAGE)),
    ...Object.fromEntries(texts),
    dashboardData: JSON.stringify(data).replaceAll('<', '\\u003c'),
    pageTitle: `${escape(words.title)} · Longtake`,
    alternates: '<meta name="robots" content="noindex, nofollow" />',
    languageLinks: '',
    page: '',
    path: `/${PLACE}`,
    dashboardStyle: STYLES.map(
      (name) => `<link rel="stylesheet" href="/style/${name}.css" />`,
    ).join(''),
  }
  const main = fill(read('website/pages/dashboard.html'), values)
  write(`${PLACE}index.html`, fill(frame, { ...values, main }))
}
