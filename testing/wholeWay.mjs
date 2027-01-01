/** The whole way through the real program: play, look ahead, switch, leave and come back. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { capture, connect } from './realProgram.mjs'

const isSecondStart = process.env.LONGTAKE_CHECK === 'second'
const { ask, run, rest, close } = await connect()
const invoke = (command, values) =>
  run((name, given) => window.__TAURI_INTERNALS__.invoke(name, given), command, values)
const engine = (...command) => invoke('engine_command', { command })
const property = (name) => engine('get_property', name)
const passed = (what) => console.log('passed:', what)
const press = (label) =>
  run((name) => {
    const button = [...document.querySelectorAll('button')].find(
      (each) => each.getAttribute('aria-label') === name || each.textContent === name,
    )
    if (!button) throw new Error(`no button ${name}`)
    button.click()
  }, label)
/** What finds no place in the row of tabs waits behind "More". */
const openTab = async (name) => {
  const find = (wanted) =>
    run((label) => {
      const tabs = [...document.querySelectorAll('aside nav button')]
      const tab = tabs.find((each) => each.textContent.trim() === label)
      tab?.click()
      return Boolean(tab)
    }, wanted)
  if (await find(name)) return
  await press(words['panel.more'])
  await rest(500)
  assert.ok(await find(name), `no tab ${name}`)
}
const read = (file) => JSON.parse(readFileSync(join(import.meta.dirname, '..', file), 'utf8'))
const language = await run(() => document.documentElement.lang)
const words = read(`languages/${language}.json`)
const bookmarks = read('extensions/bookmarks/extension.json').name
const skip = words['control.skipIntroduction']
async function until(what, isTrue, seconds = 8) {
  const end = Date.now() + seconds * 1000
  while (Date.now() < end) {
    if (await isTrue().catch(() => false)) return
    await rest(150)
  }
  throw new Error(`never happened: ${what}`)
}

await until('it plays', async () => (await property('time-pos')) > 0, 15)
if (isSecondStart) {
  const position = await property('time-pos')
  assert.ok(position > 60 && position < 90, `goes on at ${position}`)
  passed(`goes on where it was left (${position.toFixed(0)} s)`)
} else {
  assert.equal((await property('playlist')).length, 3)
  passed('the folder is in the queue')

  await until('RTX HDR rests on this screen', async () =>
    (await property('vf')).every(
      (filter) => !('nvidia-true-hdr' in (filter.params ?? {})) || filter.enabled === false,
    ),
  )
  passed('RTX HDR rests on a screen without HDR')

  await engine('seek', 15, 'absolute')
  await until('the intro can be skipped', () =>
    run((name) => document.body.textContent.includes(name), skip),
  )
  capture('real-skip')
  await press(skip)
  await until('it was skipped', async () => Math.abs((await property('time-pos')) - 40) < 3)
  passed('the intro is skipped')

  const started = Date.now()
  const size = await run(async () => {
    const picture = await fetch('http://picture.localhost/moment?seconds=80').catch(() => null)
    const image = new Image()
    image.src = 'http://picture.localhost/moment?seconds=80'
    await image.decode()
    return [image.naturalWidth, image.naturalHeight, Boolean(picture)]
  })
  assert.ok(Math.abs(size[0] - 400) < 3 && Math.abs(size[1] - 225) < 3, `it is ${size}`)
  passed(
    `a picture for the seek bar in ${Date.now() - started} ms, the first engine start included`,
  )

  await engine('set_property', 'sid', 1)
  await engine('set_property', 'pause', true)
  await until('the subtitles make room for the dock', async () => (await property('sub-pos')) < 95)
  await rest(500)
  capture('real-lift')
  await engine('set_property', 'pause', false)
  await until('they go back when it hides', async () => (await property('sub-pos')) === 100, 12)
  passed('the subtitles rise above the dock and go back')

  await engine('ab-loop')
  await engine('seek', 2, 'relative+exact')
  await engine('ab-loop')
  const beginning = await property('ab-loop-a')
  await until(
    'it jumps back to the first mark',
    async () => (await property('time-pos')) < beginning + 1.5,
    6,
  )
  capture('real-repeat')
  await engine('ab-loop')
  assert.equal(await property('ab-loop-a'), 'no')
  passed('a part is repeated between two marks')

  await invoke('extension_set_enabled', { identifier: 'longtake.bookmarks', isEnabled: true })
  await run(() =>
    document
      .querySelector('[class*=surface]')
      .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true })),
  )
  await rest(400)

  const hostile = join(import.meta.dirname, 'hostilePanel')
  await invoke('extension_install', { source: hostile })
  await invoke('extension_set_enabled', { identifier: 'example.hostile', isEnabled: true })
  await run(() =>
    window.addEventListener('message', ({ data }) => data?.hostile && (window.hostile = data)),
  )
  await press(words['control.extensions'])
  await until('the panel of extensions is read again', () =>
    run(() => /Hostile/.test(document.querySelector('aside').textContent)),
  )
  await openTab('Hostile')
  await until('the hostile panel is done', () => run(() => Boolean(window.hostile)), 30)
  const { succeeded, tried } = await run(() => window.hostile)
  assert.deepEqual(succeeded, [], 'a panel got through')
  assert.equal(await property('pause'), false)
  passed(`a hostile panel tried ${tried} ways out and found none`)
  await openTab(bookmarks[language] ?? bookmarks.en)
  const clock = 'longtake.on-screen-clock'
  await invoke('extension_set_enabled', { identifier: clock, isEnabled: true })
  await press(words['control.settings'])
  await press(words['control.extensions'])
  await until('the clock is drawn over the film', () =>
    run(() => Boolean(document.querySelector('iframe[src*=on-screen-clock]'))),
  )
  await engine('seek', 70, 'absolute')
  await engine('set_property', 'pause', true)
  await rest(1200)
  capture('real-panel')
  assert.ok((await property('video-margin-ratio-right')) > 0.2)
  assert.equal(await property('sub-use-margins'), false)
  assert.equal(await property('sub-pos'), 100, 'nothing covers them there')
  passed('the panel stands beside the film, and the subtitles stay in the middle of it')
}
await rest(600)
const history = await invoke('history_list')
assert.equal(history[0].film.endsWith('Show - 01.mkv'), true)
passed(`the film is in the history at ${history[0].position.toFixed(0)} s`)
await press(words['window.back'])
await until('one press leads back to the first page', () =>
  run(() => Boolean(document.querySelector('main article'))),
)
await rest(1200)
assert.ok(await run(() => Boolean(document.querySelector('main article'))), 'and it stays there')
passed('one press leads back to the first page')
close()
