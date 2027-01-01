/**
 * The clips of the website are too large for git and lie in a release of their own, each under a name
 * with a part of its checksum, so that an older version of the project still finds its own.
 * `npm run website` fetches what is missing. After filming, `npm run website:clips` hands the new
 * ones over and writes `website/clip/files.json`. That needs `gh`.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const FOLDER = join(import.meta.dirname, '../clip')
const LIST = join(FOLDER, 'files.json')
const RELEASE = 'website-clips'
const MARK_LENGTH = 12
const KINDS = ['.mp4', '.webm', '.webp']
const { repository } = JSON.parse(readFileSync(join(import.meta.dirname, '../site.json'), 'utf8'))

const read = () => JSON.parse(readFileSync(LIST, 'utf8'))
const sumOf = (content) => createHash('sha256').update(content).digest('hex')
const sumOfFile = (name) => sumOf(readFileSync(join(FOLDER, name)))

/** "hero-en.mp4" with the checksum "1a2b..." is "hero-en.1a2b.mp4" in the release. */
function givenName(name, sum) {
  const ending = extname(name)
  return `${name.slice(0, -ending.length)}.${sum.slice(0, MARK_LENGTH)}${ending}`
}

async function fetchOne([name, sum]) {
  const file = join(FOLDER, name)
  if (existsSync(file)) {
    // Perhaps filmed here a moment ago: to fetch the old one over it would lose it.
    if (sumOfFile(name) !== sum) console.log(`${name} is not the one of the list, and is kept`)
    return 0
  }
  const address = `${repository}/releases/download/${RELEASE}/${givenName(name, sum)}`
  const answer = await fetch(address)
  if (!answer.ok) throw new Error(`${address} answered ${answer.status}`)
  const content = Buffer.from(await answer.arrayBuffer())
  if (sumOf(content) !== sum) throw new Error(`${address} is not the clip that was meant`)
  writeFileSync(file, content)
  return 1
}

export async function fetchClips() {
  const counts = await Promise.all(Object.entries(read()).map(fetchOne))
  const count = counts.reduce((sum, each) => sum + each, 0)
  if (count > 0) console.log(`${count} clips fetched`)
}

function handOver() {
  const names = readdirSync(FOLDER).filter((name) => KINDS.includes(extname(name)))
  const sums = Object.fromEntries(names.toSorted().map((name) => [name, sumOfFile(name)]))
  const gh = (...wish) => execFileSync('gh', wish, { encoding: 'utf8' })
  const project = new URL(repository).pathname.slice(1)
  const wish = ['release', 'view', RELEASE, '-R', project, '--json', 'assets']
  const held = JSON.parse(gh(...wish)).assets.map(({ name }) => name)
  const missing = names.filter((name) => !held.includes(givenName(name, sums[name])))
  const folder = mkdtempSync(join(tmpdir(), 'longtake-clips-'))
  const files = missing.map((name) => join(folder, givenName(name, sums[name])))
  missing.forEach((name, place) => copyFileSync(join(FOLDER, name), files[place]))
  if (files.length > 0) gh('release', 'upload', RELEASE, '-R', project, ...files)
  rmSync(folder, { recursive: true })
  writeFileSync(LIST, `${JSON.stringify(sums, null, 2)}\n`)
  console.log(`${missing.length} clips handed over, ${names.length} in the list`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) handOver()
