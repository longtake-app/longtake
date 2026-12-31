/** The film behind an open panel in the real program: beside it, through it, and blurred by mpv. */
import assert from 'node:assert/strict'

import { capture, connect } from './realProgram.mjs'

const { run, rest, close } = await connect()
const invoke = (command, values) =>
  run((name, given) => window.__TAURI_INTERNALS__.invoke(name, given), command, values)
const engine = (...command) => invoke('engine_command', { command })
const hasGlass = async () =>
  (await engine('get_property', 'glsl-shaders')).some((file) => file.includes('frosted-panel'))
const margin = () => engine('get_property', 'video-margin-ratio-right')
const choose = async (place) => {
  await run((wanted) => {
    const kinds = ['solid', 'clear', 'frosted']
    const groups = [...document.querySelectorAll('aside [role=radiogroup]')]
    // The first of three are the pages of the settings themselves.
    const [, group] = groups.filter((each) => each.children.length === kinds.length)
    group.scrollIntoView({ block: 'center' })
    group.children[kinds.indexOf(wanted)].click()
  }, place)
  await rest(900)
}
const pressLast = (selector, position) =>
  run((where, at) => [...document.querySelectorAll(where)].at(at).click(), selector, position)

for (let tries = 0; tries < 40; tries += 1) {
  if ((await engine('get_property', 'duration').catch(() => 0)) > 0) break
  await rest(250)
}
await rest(1000)
console.log('drawn by', await engine('get_property', 'current-vo'))
await engine('set_property', 'pause', true)
await engine('seek', 352, 'absolute+exact')
await pressLast('[class*=dock] button', -2)
await rest(900)
await pressLast('aside [role=radio]', 1)
await rest(500)

for (const kind of ['clear', 'frosted', 'solid']) {
  await choose(kind)
  capture(`panel-${kind}`)
  assert.equal(await hasGlass(), kind === 'frosted', `the glass while ${kind}`)
  assert.equal((await margin()) > 0.1, kind === 'solid', `the room beside while ${kind}`)
}
await choose('frosted')
await pressLast('aside header button', 0)
await rest(900)
assert.equal(await hasGlass(), false, 'no glass is left when the panel is closed')
capture('panel-closed')
console.log('the panel stands beside the film, over it, and as frosted glass')
close()
