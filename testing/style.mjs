/** The look of subtitles in the real program: what the page shows is what mpv draws. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { capture, connect } from './realProgram.mjs'

const { run, rest, close } = await connect()
const invoke = (command, values) =>
  run((name, given) => window.__TAURI_INTERNALS__.invoke(name, given), command, values)
const property = (name) => invoke('engine_command', { command: ['get_property', name] })
const names = ['sub-color', 'sub-border-style', 'sub-back-color', 'sub-font', 'sub-font-size']
const read = async () =>
  Object.fromEntries(await Promise.all(names.map(async (name) => [name, await property(name)])))
const press = async (kind, position) => {
  await run(
    (selector, place) => [...document.querySelectorAll(selector)].at(place).click(),
    kind,
    position,
  )
  await rest(500)
}

await rest(2500)
await invoke('engine_command', { command: ['set_property', 'sid', 1] })
await invoke('engine_command', { command: ['set_property', 'pause', true] })
const first = await read()
console.log('at first', first)
await run(() =>
  document
    .querySelector('[class*=surface]')
    .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true })),
)
await rest(700)
const words = async () => {
  const language = await run(() => document.documentElement.lang)
  const file = join(
    import.meta.dirname,
    `../src/language/${language === 'th' ? 'thai' : 'english'}.json`,
  )
  return JSON.parse(readFileSync(file, 'utf8'))
}
await run(
  (title) => {
    const all = [...document.querySelectorAll('aside section button')]
    all.find((each) => each.textContent === title).click()
  },
  (await words())['style.title'],
)
await rest(1500)
for (const [place, name] of [
  [2, 'yellow'],
  [3, 'box'],
]) {
  await run(
    (position) => document.querySelectorAll('[class*=presets] button')[position].click(),
    place,
  )
  await rest(900)
  capture(`style-${name}`)
}
const box = await read()
assert.equal(box['sub-border-style'], 'background-box')
assert.equal(box['sub-font'], first['sub-font'], 'the font of mpv.conf stays')
await press('[class*=chosen][aria-expanded]', 0)
await rest(1200)
capture('style-fonts')
const fonts = await run(() => document.querySelectorAll('[class*=list] button span').length)
assert.ok(fonts > 50, `${fonts} fonts`)
await run(() => [...document.querySelectorAll('aside button')].at(-1).click())
await rest(700)
assert.deepEqual(await read(), first)
console.log(`passed: presets reach mpv, ${fonts} fonts are listed, and mpv.conf comes back whole`)
close()
