/**
 * The first start of the real program on an empty folder: it asks for languages and updates, keeps the
 * answers, does not ask again, and the settings find their way back. `runQuietly.ps1 -steps firstDay.mjs`
 * with a `-folder` that is not there yet.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { capture, connect } from './realProgram.mjs'

const { run, rest, close } = await connect()
const settings = () => run(() => window.__TAURI_INTERNALS__.invoke('settings_read'))
const passed = (what) => console.log('passed:', what)
const language = await run(() => document.documentElement.lang)
const words = JSON.parse(
  readFileSync(join(import.meta.dirname, `../languages/${language}.json`), 'utf8'),
)
async function until(what, isTrue, seconds = 8) {
  const end = Date.now() + seconds * 1000
  while (Date.now() < end) {
    if (await isTrue().catch(() => false)) return
    await rest(150)
  }
  throw new Error(`never happened: ${what}`)
}
const title = () => run(() => document.querySelector('main h1')?.textContent)
const press = (name, role = 'button') =>
  run(
    (wanted, kind) => {
      const all = [...document.querySelectorAll(kind === 'radio' ? '[role=radio]' : 'button')]
      const found = all.find((each) => (each.ariaLabel || each.textContent).trim() === wanted)
      if (!found) throw new Error(`nothing is called ${wanted}`)
      found.click()
    },
    name,
    role,
  )

await until('the questions are there', async () => (await title()) === words['welcome.first'])
await rest(600)
capture('first-day')
await press(words['updates.mode.notify'], 'radio')
await until('the answer is kept', async () => (await settings()).checksUpdates === true)
await press(words['welcome.firstDone'])
await until('the usual page comes', async () => (await title()) === words['welcome.title'])
passed('the first day asks, keeps the answer and leads on')

await run(() => void setTimeout(() => window.location.reload(), 50))
await rest(2500)
assert.equal(await title(), words['welcome.title'])
passed('it does not ask again')

await press(words['control.settings'])
await rest(900)
await press(words['settings.view.advanced'], 'radio')
await rest(700)
await press(words['picture.reset'])
await rest(300)
assert.equal((await settings()).checksUpdates, true, 'one press does nothing yet')
await press(words['settings.resetSure'])
await until('the settings are back', async () => (await settings()).checksUpdates === false)
assert.equal((await settings()).isSetUp, true)
capture('first-day-reset')
passed('the settings go back after the second press, and nobody is asked anew')
close()
