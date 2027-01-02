/**
 * The page of the phone in a real browser, against the door of the program as it is, on this PC
 * alone: `npm run website`, then `node testing/phoneDoor.mjs`. The page comes with the same rules
 * as on the website, or from there: `node testing/phoneDoor.mjs https://longtakeplayer.com/remote/`.
 */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as rest } from 'node:timers/promises'

import { openBrowser } from './ownBrowser.mjs'
import { REMOTE, serveRemote } from './sandbox/remotePage.mjs'

const PROJECT = join(import.meta.dirname, '..')
const [, , page = REMOTE] = process.argv
const LONGEST_MILLISECONDS = 8000

const website = serveRemote(
  join(PROJECT, 'website/output/remote'),
  join(PROJECT, 'website/headers.txt'),
)
const wishes = ['test', '--lib', 'a_browser_visits', '--', '--ignored', '--nocapture']
const program = spawn('cargo', wishes, {
  cwd: join(PROJECT, 'src-tauri'),
  stdio: ['pipe', 'pipe', 'ignore'],
})
const lines = createInterface({ input: program.stdout })
const hears = (name) =>
  new Promise((resolve) => {
    const listen = (line) => {
      if (!line.includes(`${name} `)) return
      lines.off('line', listen)
      resolve(line.slice(line.indexOf(name) + name.length + 1))
    }
    lines.on('line', listen)
  })
function ask(name) {
  const answer = hears(name)
  program.stdin.write(`${name}\n`)
  return answer
}

const browsers = []
async function openPhone(code) {
  const port = 18640 + browsers.length
  const phone = await openBrowser(port, ['--allow-loopback-in-peer-connection'])
  browsers.push(phone)
  await phone.size(390, 844)
  await phone.open(`${page}#${code}`, 300)
  return phone
}
const status = (phone) => phone.run(() => document.querySelector('main')?.dataset.status)
async function until(what, isTrue) {
  const began = Date.now()
  while (Date.now() - began < LONGEST_MILLISECONDS) {
    if (await isTrue()) return console.log(`  ${what}: ${Date.now() - began} ms`)
    await rest(50)
  }
  throw new Error(`never happened: ${what}`)
}

try {
  const code = await ask('code')
  const phone = await openPhone(code)
  await until('it is in', async () => (await status(phone)) === 'open')
  assert.equal(await phone.run(() => location.hash), '', 'the code is not in the address')
  await until('it shows the film', () =>
    phone.run(() => document.querySelector('h1')?.textContent === 'Spring'),
  )
  await phone.run(() => document.querySelector('button[class*=play]')?.click())
  await until('its orders arrive', async () => (await ask('orders')).includes('TogglePlaying'))

  const late = await openPhone(code)
  await until('the code is used up', async () => (await status(late)) === 'over')
  await phone.open(page, 300)
  await until('it comes back after the page was loaded again', async () => {
    return (await status(phone)) === 'open'
  })
  program.stdin.write('remove\n')
  await until('it is told that it was removed', async () => (await status(phone)) === 'over')

  const next = await openPhone(await ask('code'))
  await until('another one is in', async () => (await status(next)) === 'open')
  program.stdin.write('end\n')
  await until('it is told that the door closed', async () => (await status(next)) === 'over')
  assert.deepEqual(
    browsers.flatMap(({ problems }) => problems),
    [],
  )
  console.log('the page and the door understand each other')
} finally {
  await Promise.all(browsers.map((browser) => browser.close()))
  program.stdin.end()
  website.close()
}
