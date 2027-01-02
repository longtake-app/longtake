/**
 * What people suggested on the website, for the maintainer to decide:
 * `npm run translations` writes the suggestions into a file, where "take" or "decline" is put as
 * the decision of each, and `npm run translations -- --apply` does what it says. With `--local` it
 * works with the database of `wrangler dev`.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const PROJECT = join(import.meta.dirname, '..')
const FOLDER = join(PROJECT, 'testing/work/translations')
/** Wrangler is no part of the project. Started like this it needs no shell to read the words. */
const NPX = join(dirname(process.execPath), 'node_modules/npm/bin/npx-cli.js')
const DECISIONS = join(FOLDER, 'decisions.json')
const ORDERS = join(FOLDER, 'declined.sql')
const CREDITS = 'website/translators.json'
const wishes = process.argv.slice(2)
const place = wishes.includes('--local') ? '--local' : '--remote'

const read = (file) => JSON.parse(readFileSync(join(PROJECT, file), 'utf8'))
const write = (file, content) => writeFileSync(file, `${JSON.stringify(content, null, 2)}\n`)
const english = read('languages/en.json')

function askDatabase(...wish) {
  const command = [
    'wrangler',
    'd1',
    'execute',
    'longtake-translations',
    place,
    '--json',
    '--yes',
    ...wish,
  ]
  const given = [NPX, ...command, '--config', 'website/wrangler.jsonc']
  const options = { cwd: PROJECT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }
  return JSON.parse(execFileSync(process.execPath, given, options))[0].results
}

function suggestions() {
  const rows = askDatabase('--command', 'SELECT * FROM suggested ORDER BY language, name')
  const books = Object.fromEntries(rows.map(({ language }) => [language, null]))
  for (const language of Object.keys(books)) books[language] = read(`languages/${language}.json`)
  const readsWell = ({ language, name, text }) => books[language][name] === text
  const agreeing = (language, name) =>
    rows.find((row) => row.language === language && row.name === name && readsWell(row))?.agree ?? 0
  return rows
    .filter((row) => row.name in english && !readsWell(row))
    .map(({ language, name, text, agree, credit }) => ({
      language,
      name,
      english: english[name],
      now: books[language][name],
      readsWellNow: agreeing(language, name),
      suggested: text,
      agree,
      credit,
      decision: '',
    }))
}

function list() {
  const found = suggestions()
  mkdirSync(FOLDER, { recursive: true })
  write(DECISIONS, found)
  for (const each of found) {
    console.log(`${each.language} ${each.name}: "${each.english}"`)
    console.log(`  now        ${each.now} (${each.readsWellNow})`)
    console.log(`  suggested  ${each.suggested} (${each.agree})`)
  }
  console.log(`${found.length} suggestions in ${DECISIONS}`)
}

function apply() {
  const decided = JSON.parse(readFileSync(DECISIONS, 'utf8'))
  const taken = decided.filter(({ decision }) => decision === 'take')
  const declined = decided.filter(({ decision }) => decision === 'decline')
  const credits = read(CREDITS)
  for (const { language, name, suggested, credit } of taken) {
    const file = `languages/${language}.json`
    write(join(PROJECT, file), { ...read(file), [name]: suggested })
    const names = new Set(credits[language])
    if (credit) credits[language] = [...names.add(credit)]
  }
  write(join(PROJECT, CREDITS), credits)
  if (declined.length > 0) {
    const quoted = (text) => `'${text.replaceAll("'", "''")}'`
    const values = declined.map(
      ({ language, name, suggested }) => `(${[language, name, suggested].map(quoted).join(', ')})`,
    )
    const order = 'INSERT OR IGNORE INTO declined (language, name, text) VALUES'
    writeFileSync(ORDERS, `${order} ${values.join(', ')};`)
    askDatabase('--file', ORDERS)
  }
  const languages = [...new Set(taken.map(({ language }) => language))]
  if (languages.length > 0) {
    const check = ['development/checkLanguages.mjs', ...languages]
    execFileSync(process.execPath, check, { cwd: PROJECT, stdio: 'inherit' })
  }
  console.log(`${taken.length} taken, ${declined.length} declined`)
}

if (wishes.includes('--apply')) apply()
else list()
