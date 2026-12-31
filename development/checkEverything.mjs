/** Every check at once: `npm run check`. Says what failed, and nothing else of what passed. */
import { spawn } from 'node:child_process'
import { join } from 'node:path'

const PROJECT = join(import.meta.dirname, '..')
const PROGRAM = join(PROJECT, 'src-tauri')
const FORMATTED =
  '*.json *.ts *.js README.md RESUME.md config development docs extension-host extensions ' +
  'languages src src-tauri/*.json testing tests website'
/** Those in one row wait for each other, because they share a folder; the rows do not. */
const rows = [
  [['npm run lint'], ['npx tsc --noEmit'], ['npx vite build']],
  [['npx vitest run']],
  [['node development/checkLanguages.mjs'], [`npx prettier --check ${FORMATTED}`], ['npm audit']],
  [
    ['cargo clippy --all-targets -- -D warnings', PROGRAM],
    ['cargo test --lib', PROGRAM],
    ['cargo audit', PROGRAM],
  ],
]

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
      resolve(code === 0)
    })
  })
}

async function inOrder(row) {
  const results = []
  for (const each of row) results.push(await check(each))
  return results
}

const results = (await Promise.all(rows.map(inOrder))).flat()
if (results.includes(false)) process.exitCode = 1
else console.log('everything passed')
