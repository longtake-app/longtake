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
const dropped = async () =>
  (await engine('get_property', 'frame-drop-count')) +
  (await engine('get_property', 'mistimed-frame-count'))
await engine('set_property', 'pause', false)
await rest(1500)
/** What mpv itself says each step of a picture takes on the graphics card, in microseconds. */
const { fresh = [], redraw = [] } = await engine('get_property', 'vo-passes')
const passes = [...fresh, ...redraw].map((pass) => ({
  name: pass.desc,
  takes: Math.round(pass.avg / 1000),
}))
const sum = (some) => some.reduce((total, { takes }) => total + takes, 0)
const ofGlass = passes.filter(({ name }) => name.includes('frosted'))
console.log(passes)
console.log(`the glass ${sum(ofGlass)} of ${sum(passes)} microseconds for a picture`)
const ROUNDS = 2
const MOST_LOST_IN_A_ROUND = 2
/** Lets the film play on, with the panel still or opened and closed, and counts what was late. */
const play = async (isMoving) => {
  const before = await dropped()
  const drawn = await run(async (moves) => {
    const gaps = []
    let last = performance.now()
    const button = () => [...document.querySelectorAll('[class*=dock] button')].at(-2)
    const presses = [600, 1300, 2000, 2700]
    const start = last
    while (last - start < 3400) {
      const now = await new Promise(requestAnimationFrame)
      gaps.push(now - last)
      last = now
      if (moves && now - start > presses[0]) {
        presses.shift()
        button().click()
      }
    }
    return { drawn: gaps.length, late: gaps.filter((gap) => gap > 25).length }
  }, isMoving)
  return { ...drawn, lost: (await dropped()) - before }
}
// Another player that is open costs pictures too, so the still panel is the measure.
const [still, moving] = [[], []]
for (let round = 0; round < ROUNDS; round += 1) {
  still.push(await play(false))
  moving.push(await play(true))
}
const lostIn = (rounds) => rounds.reduce((total, { lost }) => total + lost, 0)
console.log(`the panel is still: ${JSON.stringify(still)}`)
console.log(`the glass comes and goes: ${JSON.stringify(moving)}`)
const lost = lostIn(moving) - lostIn(still)
assert.ok(lost <= MOST_LOST_IN_A_ROUND * ROUNDS, `the glass costs ${lost} pictures of the film`)
await pressLast('aside header button', 0)
await rest(900)
assert.equal(await hasGlass(), false, 'no glass is left when the panel is closed')
capture('panel-closed')
console.log('the panel stands beside the film, over it, and as frosted glass')
close()
