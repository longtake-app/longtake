/**
 * The rules of this project that no other tool looks after: every file is short, no line is long,
 * and no name is an abbreviation. Used by `npm run lint`.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

import rules from './styleRules.json' with { type: 'json' }

const project = join(import.meta.dirname, '..')

function filesBelow(folder) {
  return (
    readdirSync(join(project, folder), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && rules.endings.includes(extname(entry.name)))
      // Nothing but sentences in many languages, as long as those are.
      .filter((entry) => !rules.textOnly.includes(entry.name))
      .map((entry) => join(entry.parentPath, entry.name))
  )
}

/** `openSpeedMenu`, `open_speed_menu` and `open-speed-menu` are the same three words. */
function wordsOf(name) {
  return name.split(/[^A-Za-z]+|(?<=[a-z])(?=[A-Z])/).map((word) => word.toLowerCase())
}

function withoutText(line) {
  return line.replace(/(['"`]).*?\1/g, '').replace(/\/\/.*|\/\*.*|^\s*\*.*/, '')
}

/**
 * The names this project gives, not the words of a language or of mpv: `fn` is Rust's, `btn` would
 * be ours. What an import brings was named by others too.
 */
function namesIn(line, ending) {
  const expressions = rules.declarations[ending].map((each) => new RegExp(each, 'g'))
  const text = withoutText(line)
  return expressions.flatMap((each) => [...text.matchAll(each)].map(([, name]) => name))
}

function abbreviationIn(line, ending) {
  if (/^import /.test(line)) return undefined
  const words = namesIn(line, ending).flatMap(wordsOf)
  const isOurs = (word) => !rules.namesOfOthers.includes(word)
  return words.find((word) => rules.abbreviations.includes(word) && isOurs(word))
}

function problemsIn(file) {
  const lines = readFileSync(file, 'utf8').split('\n')
  const problems = []
  if (lines.length > rules.longestFile) problems.push(`has ${lines.length} lines`)
  lines.forEach((line, position) => {
    const place = `line ${position + 1}`
    if (line.length > rules.longestLine) problems.push(`${place} is ${line.length} long`)
    const short = abbreviationIn(line, extname(file))
    if (short) problems.push(`${place} abbreviates: ${short}`)
  })
  return problems.map((problem) => `${file.slice(project.length + 1)} ${problem}`)
}

const problems = rules.folders.flatMap(filesBelow).flatMap(problemsIn)
for (const problem of problems) console.error(problem)
if (problems.length > 0) process.exit(1)
console.log('every file is short and speaks in whole words')
