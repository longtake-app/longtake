/**
 * Every check at once: `npm run check`. Says what failed, and nothing else of what passed. GitHub
 * runs `npm run check page` and `npm run check program` on two machines.
 */
import { spawn } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { join } from 'node:path'

import { writeSummary } from './checkSummary.mjs'

// The tests find no runner where the drive is written small, as some terminals do: f: for F:.
const PROJECT = realpathSync.native(join(import.meta.dirname, '..'))
const PROGRAM = join(PROJECT, 'src-tauri')
const FORMATTED =
  '*.json *.ts *.js *.md config development docs extension-host extensions ' +
  'languages src src-tauri/*.json testing tests website'
const BUILD = ['npx vite build']
/** Those in one row wait for each other, because they share a folder; the rows do not. */
const page = [
  [['npm run lint'], ['npx tsc --noEmit'], BUILD],
  [['npx vitest run']],
  [['node development/checkContribution.mjs'], ['node development/checkLanguages.mjs']],
  [[`npx prettier --check ${FORMATTED}`], ['npm audit']],
]
const program = [
  ['cargo clippy --all-targets -- -D warnings', PROGRAM],
  ['cargo test --lib', PROGRAM],
  ['cargo audit', PROGRAM],
]
// The program holds the built page, which a machine of its own has to build first.
const parts = { page, program: [[BUILD, ...program]], all: [...page, program] }
const [, , wanted = 'all'] = process.argv
const rows = parts[wanted]
if (!rows) throw new Error(`there is no part "${wanted}": ${Object.keys(parts).join(', ')}`)

function check([command, folder = PROJECT]) {
  return new Promise((resolve) => {
    const started = Date.now()
    const work = spawn(command, { cwd: folder, shell: true })
    let said = ''
    for (const stream of [work.stdout, work.stderr]) stream.on('data', (part) => (said += part))
    work.on('close', (code) => {
      const seconds = ((Date.now() - started) / 1000).toFixed(1)
      console.log(`${code === 0 ? 'passed' : 'FAILED'}  ${command.slice(0, 60)}  (${seconds} s)`)
      if (code !== 0) console.log(said)
      resolve({ command, seconds, said, isPassed: code === 0 })
    })
  })
}

async function inOrder(row) {
  const results = []
  for (const each of row) results.push(await check(each))
  return results
}

const results = (await Promise.all(rows.map(inOrder))).flat()
writeSummary(wanted, results)
if (results.some(({ isPassed }) => !isPassed)) process.exitCode = 1
else console.log('everything passed')
