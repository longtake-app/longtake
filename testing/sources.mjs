/** Adds from the list and from GitHub in the real program. It asks the network. */
import assert from 'node:assert/strict'

import { capture, connect } from './realProgram.mjs'

const { run, rest, close } = await connect()
const invoke = (command, values) =>
  run((name, given) => window.__TAURI_INTERNALS__.invoke(name, given), command, values)
const property = (name) => invoke('engine_command', { command: ['get_property', name] })
const passed = (what) => console.log('passed:', what)

async function until(what, isTrue, seconds = 20) {
  const end = Date.now() + seconds * 1000
  while (Date.now() < end) {
    if (await isTrue().catch(() => false)) return
    await rest(150)
  }
  throw new Error(`never happened: ${what}`)
}

/** Presses what has this name; the last one, which is the one of an open question. */
const press = (role, name, inside = 'body') =>
  run(
    (kind, text, place) => {
      const all = [...document.querySelector(place).querySelectorAll(kind)]
      const found = all.filter((each) => [each.ariaLabel, each.textContent].includes(text)).at(-1)
      if (!found) throw new Error(`no ${kind} ${text}`)
      found.click()
    },
    role,
    name,
    inside,
  )
const isShown = (text) => run((wanted) => document.body.textContent.includes(wanted), text)
const held = async (identifier) =>
  (await invoke('extensions_list')).find((each) => each.identifier === identifier)

await until('it plays', async () => (await property('time-pos')) > 0)
await invoke('settings_change', { changes: { language: 'en' } })
if ((await run(() => document.documentElement.lang)) !== 'en') {
  throw new Error('this folder began in another language: it is English from the next start on')
}
// A run that was stopped halfway leaves behind what it had fetched.
for (const { identifier, source } of await invoke('extensions_list')) {
  if (source === 'installed') await invoke('extension_remove', { identifier })
}
await run(() => {
  const surface = document.querySelector('[class*=surface]')
  surface.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))
})
await rest(500)
await press('button', 'Extensions')
await rest(400)
await press('button', 'Browse')
await until('the list is there', () => isShown('Anime4K Thin Lines'))
await run(() => {
  const name = [...document.querySelectorAll('strong')].find((each) =>
    each.textContent.includes('Thin Lines'),
  )
  const card = name.closest('article')
  ;[...card.querySelectorAll('button')].find((each) => each.textContent === 'Install').click()
})
await until('the question', () => run(() => Boolean(document.querySelector('dialog[open]'))))
assert.equal(await held('catalogue.anime4k-thin'), undefined)
await rest(500)
capture('real-question')
const [open] = ['dialog[open] button']
await run((buttons) => {
  ;[...document.querySelectorAll(buttons)].find((each) => each.textContent === 'Install').click()
}, open)
await until('it is on', async () => (await held('catalogue.anime4k-thin'))?.isEnabled)
await until('mpv draws with it', async () =>
  (await property('glsl-shaders')).some((file) => file.endsWith('Anime4K_Thin_HQ.glsl')),
)
const before = await property('time-pos')
await until('the film goes on', async () => (await property('time-pos')) > before + 0.5)
await rest(600)
capture('real-discover')
passed('an effect of the list is fetched, asked about, added and drawn with')

const STORED = 'longtake.go-to-time'
const isDrawn = () =>
  run((name) => {
    const picture = document.querySelector(`img[src*="/store/pictures/${name}/icon"]`)
    return Boolean(picture?.complete && picture.naturalWidth > 0)
  }, STORED)
const { madeAt, entries } = await invoke('catalogue_renew')
assert.ok(entries.some(({ manifest }) => manifest.identifier === STORED))
await until('the icon comes from the store', isDrawn)
const stored = await invoke('catalogue_fetch', { identifier: STORED })
await invoke('extension_install', { source: stored.source })
assert.equal((await held(STORED)).origin.from, 'catalogue')
passed(`a package of the store of ${madeAt} is proven and put in, and its icon is shown`)

const project = { address: 'https://github.com/po5/thumbfast', file: null }
const { manifest, source } = await invoke('github_fetch', project)
assert.equal(manifest.kind, 'script')
await invoke('extension_install', { source })
const { origin, version } = await held(manifest.identifier)
assert.equal(origin.from, 'github')
passed(`${manifest.name.en} ${version} comes from GitHub`)

const updates = await invoke('extension_updates')
assert.deepEqual(updates, { versions: {}, problems: {} })
passed('what was just fetched has no update')
close()
