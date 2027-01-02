/**
 * Writes the licence of the program and of everything that is inside it, as they ask for:
 * `node development/gatherLicences.mjs dist/licences.txt`
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import missing from './missingLicences.json' with { type: 'json' }

const { sameProject, texts } = missing
const PROJECT = join(import.meta.dirname, '..')
const LARGEST_ANSWER = 64 * 1024 * 1024
const IS_LICENCE = /^(licen[cs]e|copying|notice|copyright|unlicense)/i

const readData = (file) => JSON.parse(readFileSync(join(PROJECT, file), 'utf8'))
const ask = (options) =>
  execFileSync('cargo', options, {
    cwd: join(PROJECT, 'src-tauri'),
    encoding: 'utf8',
    maxBuffer: LARGEST_ANSWER,
    stdio: ['ignore', 'pipe', 'ignore'],
  })

const textOf = (file) => readFileSync(file, 'utf8').replace(/\r/g, '').trim()

/** Some have a folder of them, in which the files are named after the licence. */
const FOLDER = 'LICENSES'

function textsIn(folder) {
  const files = readdirSync(folder, { withFileTypes: true })
  if (files.some((file) => file.isDirectory() && file.name === FOLDER)) {
    const inside = join(folder, FOLDER)
    return readdirSync(inside).map((name) => textOf(join(inside, name)))
  }
  return files
    .filter((file) => file.isFile() && IS_LICENCE.test(file.name))
    .map((file) => textOf(join(folder, file.name)))
}

function ofThePage() {
  const { packages } = readData('package-lock.json')
  return Object.entries(packages)
    .filter(([path, entry]) => path && !entry.dev && existsSync(join(PROJECT, path)))
    .map(([path, { version, license }]) => {
      const name = path.split('node_modules/').at(-1)
      const source = `https://www.npmjs.com/package/${name}/v/${version}`
      return { name, version, licence: license, source, texts: textsIn(join(PROJECT, path)) }
    })
}

/** Only what is linked for Windows: tools that build it leave nothing in the program. */
function ofTheProgram() {
  const target = 'x86_64-pc-windows-msvc'
  const format = ['--prefix', 'none', '--format', '{p}']
  const tree = ask(['tree', '--target', target, '-e', 'normal', ...format])
  const linked = new Set(tree.split('\n').map((line) => line.split(' ').slice(0, 2).join(' ')))
  const all = JSON.parse(ask(['metadata', '--format-version', '1', '--filter-platform', target]))
  return all.packages
    .filter(({ name, version }) => name !== 'longtake' && linked.has(`${name} v${version}`))
    .map(({ name, version, license, manifest_path: manifest }) => {
      const source = `https://crates.io/crates/${name}/${version}`
      return { name, version, licence: license, source, texts: textsIn(dirname(manifest)) }
    })
}

const everything = [...ofThePage(), ...ofTheProgram()]
const heading = ({ name, version, licence, source }) => `${name} ${version} (${licence}) ${source}`

/** Some leave the text out of their package: those of the same project have it. */
for (const part of everything.filter(({ texts }) => texts.length === 0)) {
  const same = everything.find(({ name }) => name === sameProject[part.name])
  part.texts = same?.texts ?? [texts[part.name]].filter(Boolean)
}

/** Hundreds share the same text: it is written once, below the names of all of them. */
const sharers = new Map()
for (const part of everything) {
  for (const text of part.texts) {
    const same = text.replace(/\s+/g, ' ')
    const { names = [] } = sharers.get(same) ?? {}
    sharers.set(same, { text, names: [...names, heading(part)] })
  }
}
const line = '='.repeat(80)
const chapters = [...sharers.values()].map(({ text, names }) => `${names.join('\n')}\n\n${text}`)
const { name, version, license, repository } = readData('package.json')
const own = { name, version, licence: license, source: repository }
chapters.unshift(`${heading(own)}\n\n${readFileSync(join(PROJECT, 'LICENSE'), 'utf8').trim()}`)
writeFileSync(join(PROJECT, process.argv[2]), chapters.join(`\n\n${line}\n\n`))

const silent = everything.filter(({ texts }) => texts.length === 0)
console.log(`${everything.length} licences, ${silent.length} without a text`)
for (const part of silent) console.error(`  ${heading(part)}`)
if (silent.length > 0) process.exitCode = 1
