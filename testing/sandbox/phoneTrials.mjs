/**
 * A phone as a remote control, with the real program, the real mpv and a browser in place of the
 * phone. The code is read from what the program draws, outside of the sandbox, by `readCode.py`.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { env } from 'node:process'
import { setTimeout as rest } from 'node:timers/promises'

import { connect, openPort } from './ownWindow.mjs'
import { REMOTE, serveRemote } from './remotePage.mjs'

const PROGRAM = 'longtake.exe'
const ENGINE = 'C:\\Program Files\\mpv'
const BROWSER = join(env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe')
const PHONE_PORT = 18610
const LONGEST_MILLISECONDS = 40000
const PHONE_SIZE = '390,844'

async function until(what, isTrue) {
  const ends = Date.now() + LONGEST_MILLISECONDS
  let last = null
  while (Date.now() < ends) {
    try {
      const answer = await isTrue()
      if (answer) return answer
    } catch (problem) {
      last = problem
    }
    await rest(300)
  }
  throw new Error(`never happened: ${what}. ${last?.message ?? ''}`)
}

/** Where the program listens, other than for this test. */
function listening(identifier) {
  const where = `-OwningProcess ${identifier} -ErrorAction SilentlyContinue`
  const ways = `Get-NetTCPConnection -State Listen ${where}; Get-NetUDPEndpoint ${where}`
  const command = `& { ${ways} } | ForEach-Object { $_.LocalAddress }`
  const wish = ['-NoProfile', '-Command', `${command}; exit 0`]
  return execFileSync('powershell', wish, { encoding: 'utf8' }).split(/\s+/).filter(Boolean)
}

const pressNamed = (wanted) => {
  const all = [...document.querySelectorAll('button')]
  const found = all.find((each) => (each.ariaLabel || each.textContent).trim() === wanted)
  if (!found) throw new Error(`no button "${wanted}": ${all.map((each) => each.ariaLabel)}`)
  found.click()
}
const textOf = (page) => page.run(() => document.body.innerText)

function openPhone(number, address) {
  const port = PHONE_PORT + number
  const words = ['--headless=new', '--no-first-run', '--mute-audio', `--window-size=${PHONE_SIZE}`]
  const places = [`--remote-debugging-port=${port}`, `--user-data-dir=C:\\Phone${number}`]
  spawn(BROWSER, [...words, ...places, address], { stdio: 'ignore' })
  return connect(new URL(address).host, port)
}

export function phoneTrials({ given, results, before, place, quietly, tell, picture }) {
  const words = JSON.parse(readFileSync(join(given, 'program.words.json'), 'utf8'))
  const skips = words['control.skipBack'].replace('{seconds}', '10')
  let program
  let pc
  let phone
  let address
  const invoke = (command, values) =>
    pc.run((...wish) => window.__TAURI_INTERNALS__.invoke(...wish), command, values)
  const engine = (name) => invoke('engine_command', { command: ['get_property', name] })

  return {
    async 'nothing listens until somebody asks for a phone'() {
      await quietly(join(given, `Longtake_${before}_x64-setup.exe`))
      cpSync(join(given, PROGRAM), join(place, PROGRAM))
      mkdirSync(ENGINE, { recursive: true })
      cpSync(join(given, 'mpv.exe'), join(ENGINE, 'mpv.exe'))
      openPort(PROGRAM)
      program = spawn(join(place, PROGRAM), { stdio: 'ignore' })
      pc = await connect('tauri.localhost')
      await rest(3000)
      assert.deepEqual(listening(program.pid), [])
    },
    async 'the code that is drawn leads to the page'() {
      await pc.run(pressNamed, words['phone.title'])
      const drawing = await until('a code', () =>
        pc.run(() => document.querySelector('figure svg[role=img] path')?.getAttribute('d')),
      )
      const size = await pc.run(
        () => document.querySelector('figure svg[role=img]').viewBox.baseVal.width - 6,
      )
      writeFileSync(join(results, 'code.json'), JSON.stringify({ drawing, size }))
      await pc.take(picture('phone-code'))
      const read = join(given, 'address.txt')
      await until('it is read', () => existsSync(read) && readFileSync(read, 'utf8'))
      const drawn = readFileSync(read, 'utf8')
      assert.match(drawn, /^https:\/\/longtakeplayer\.com\/remote\/#[\w-]{138}$/)
      const { hash } = new URL(drawn)
      const host = [...Buffer.from(hash.slice(1), 'base64url').subarray(1, 5)].join('.')
      tell(`the door is at ${host}, and listens at ${listening(program.pid)}`)
      assert.deepEqual(listening(program.pid), [host], 'in the home network alone')
      // The same page as on the website, from the build of this project.
      serveRemote(join(given, 'remote'), join(given, 'headers.txt')).unref()
      address = `${REMOTE}${hash}`
    },
    async 'the phone comes in, and the code is used up'() {
      phone = await openPhone(1, address)
      await until('the phone is in', async () =>
        (await textOf(phone)).includes(words['phone.title']),
      )
      await until('the PC lists it', async () => (await textOf(pc)).includes(words['phone.here']))
      assert.equal(await phone.run(() => location.hash), '', 'the key is not in the address')
      const late = await openPhone(2, address)
      await until('another one is sent away', async () =>
        (await textOf(late)).includes(words['phone.over']),
      )
    },
    async 'it sees the film and controls it'() {
      await invoke('play_files', { files: [join(given, 'film.mkv')] })
      await until('the film moves', async () => (await engine('time-pos')) > 12)
      await until('the phone shows it', () =>
        phone.run(() => document.querySelector('h1') !== null),
      )
      await until('with a picture', () =>
        phone.run(() => document.querySelector('img')?.naturalWidth > 0),
      )
      await rest(1200)
      await phone.take(picture('phone-film'))
      await pc.take(picture('phone-pc'))
      await phone.run(pressNamed, words['control.pause'])
      await until('it pauses', async () => (await engine('pause')) === true)
      const from = await engine('time-pos')
      await phone.run(pressNamed, skips)
      await until('it goes back', async () => (await engine('time-pos')) < from - 8)
      await phone.run(pressNamed, words['control.play'])
      await until('it plays', async () => (await engine('pause')) === false)
    },
    async 'it comes back by itself after the page was loaded again'() {
      // A page that goes away does not answer any more.
      void phone.run(() => location.reload())
      await rest(1500)
      await until('it is in again', () => phone.run(() => document.querySelector('h1') !== null))
      await until('the PC lists it', async () => (await textOf(pc)).includes(words['phone.here']))
    },
    async 'once it is disconnected it is out, and nothing listens any more'() {
      await pc.run(pressNamed, words['phone.end'])
      await until('it is out', async () => (await textOf(phone)).includes(words['phone.over']))
      await phone.take(picture('phone-over'))
      await until('the door is closed', () => listening(program.pid).length === 0)
      program.kill()
    },
  }
}
