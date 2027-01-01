/** The older version renews itself from the public releases, as it does on the PC of a stranger. */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as rest } from 'node:timers/promises'

import { connect, openPort } from './ownWindow.mjs'

const PROGRAM = 'longtake.exe'
const PAGE = 'tauri.localhost'
const LONGEST_MILLISECONDS = 60000
/** What a person has set before, to see that a new version leaves it alone. */
const OWN_SKIP_SECONDS = 17
/** Up to 0.2.6 the settings could not be opened without an mpv. Any file counts as one until it starts. */
const SOME_PROGRAM = 'C:\\Node\\node.exe'

async function until(what, isTrue) {
  const ends = Date.now() + LONGEST_MILLISECONDS
  while (Date.now() < ends) {
    if (await isTrue()) return
    await rest(200)
  }
  throw new Error(`never happened: ${what}`)
}

const isRunning = () =>
  execFileSync('tasklist', ['/FI', `IMAGENAME eq ${PROGRAM}`], { encoding: 'utf8' }).includes(
    PROGRAM,
  )

export function updateTrials({ given, version, before, place, installed, quietly, picture }) {
  const words = JSON.parse(readFileSync(join(given, 'program.json'), 'utf8'))
  const say = (name, number) => words[name].replace('{version}', number)

  async function enter() {
    const page = await connect(PAGE)
    await rest(2000)
    /** A button that still shows its tick takes no press yet, so it is waited for. */
    const press = (wanted) =>
      until(`"${wanted}" can be pressed`, () =>
        page.run((name) => {
          const all = [...document.querySelectorAll('button:not(:disabled)')]
          const isIt = (each) => [each.ariaLabel, each.textContent.trim()].includes(name)
          const found = all.find(isIt)
          found?.click()
          return Boolean(found)
        }, wanted),
      )
    const reads = (wanted) =>
      page.run((text) => document.body.innerText.includes(text), wanted).catch(() => false)
    const invoke = (command, values) =>
      page.run((...wish) => window.__TAURI_INTERNALS__.invoke(...wish), command, values)
    return { ...page, press, reads, invoke }
  }

  async function begin(changes) {
    await quietly(join(given, `Longtake_${before}_x64-setup.exe`))
    assert.equal(installed(), before)
    openPort(PROGRAM)
    return start({ skipSeconds: OWN_SKIP_SECONDS, ...changes })
  }

  /** What is set counts from the next start on, as when somebody has ticked it the day before. */
  async function start(changes) {
    const open = () => spawn(join(place, PROGRAM), { stdio: 'ignore', detached: true }).unref()
    open()
    const first = await enter()
    await first.invoke('settings_change', { changes })
    await first.press(words['window.close'])
    await until('it closes', () => !isRunning())
    open()
    return enter()
  }

  async function end() {
    await quietly(join(place, 'uninstall.exe'), '/DELETEAPPDATA')
    assert.equal(installed(), null)
  }

  return {
    async 'renewed with the buttons of the settings'() {
      const old = await begin({ enginePath: SOME_PROGRAM })
      await old.press(words['control.settings'])
      await rest(800)
      await old.press(words['settings.view.system'])
      await until('the version is shown', () => old.reads(say('updates.program', before)))
      await old.press(words['updates.check'])
      await until('a newer one is found', () => old.reads(say('updates.version', version)))
      await old.press(words['updates.programDownload'])
      await until('it is fetched and proven', () => old.reads(words['updates.programRestart']))
      await old.take(picture('update-ready'))
      await old.press(words['updates.programRestart'])
      await until('the new one is put in', () => installed() === version)
      await until('it opens again', isRunning)
      const renewed = await enter()
      const settings = await renewed.invoke('settings_read')
      assert.equal(settings.skipSeconds, OWN_SKIP_SECONDS, 'what was set is still set')
      await renewed.press(words['control.settings'])
      await rest(800)
      await renewed.press(words['settings.view.system'])
      await until('the new version', () => renewed.reads(say('updates.program', version)))
      await renewed.take(picture('update-done'))
      await renewed.press(words['window.close'])
      await until('it closes', () => !isRunning())
      await end()
    },
    async 'renewed by itself when it is closed'() {
      const old = await begin({ updatesProgramItself: true })
      const news = say('updates.programReady', version)
      await until('it says that one waits', () => old.reads(news))
      assert.equal(installed(), before, 'nothing changes while it is open')
      await old.press(words['window.close'])
      await until('the new one is put in', () => installed() === version)
      await rest(3000)
      assert.ok(!isRunning(), 'somebody who closed it does not see it open again')
      await end()
    },
  }
}
