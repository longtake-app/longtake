/**
 * How far the film is, on the icon of the real program in the taskbar. A test has no icon there, so
 * it is given one for a moment, and the pictures show it while it plays, pauses and is closed:
 * `powershell -NoProfile -File testing/runQuietly.ps1 -films '<film>' -steps taskbar.mjs
 * -folder data-taskbar`. Pictures lie in `testing/work/taskbar`.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

import { connect } from './realProgram.mjs'

const [, , windowHandle] = process.argv
const PICTURES = join(import.meta.dirname, 'work/taskbar')
/** In which Windows draws what stands still. */
const YELLOW = /fffce100/
mkdirSync(PICTURES, { recursive: true })
const { run, rest, close } = await connect()
const invoke = (command, values) =>
  run((...wish) => window.__TAURI_INTERNALS__.invoke(...wish), command, values)
const engine = (...command) => invoke('engine_command', { command })
const icon = (wish, name = '') => {
  const script = join(import.meta.dirname, 'taskbarIcon.ps1')
  const file = name && join(PICTURES, `${name}.png`)
  const values = ['-window', windowHandle, '-wish', wish, ...(file ? ['-file', file] : [])]
  const answer = execFileSync('powershell', ['-NoProfile', '-File', script, ...values])
  return answer.toString().trim()
}

for (let tries = 0; (await engine('get_property', 'time-pos').catch(() => 0)) <= 0; tries += 1) {
  assert.ok(tries < 60, 'the film never plays')
  await rest(250)
}
const duration = await engine('get_property', 'duration')
const goTo = async (share) => {
  await engine('seek', share * duration, 'absolute+exact')
  await rest(1500)
}
icon('add')
await rest(1200)
await goTo(0.3)
const playing = icon('draw', 'playing')
console.log('playing:', playing)
await goTo(0.7)
await engine('set_property', 'pause', true)
await rest(1200)
const paused = icon('draw', 'paused')
console.log('paused:', paused)
// As a person goes back to the first page.
await run(() => document.querySelector('header button').click())
await rest(1500)
const closed = icon('draw', 'closed')
console.log('closed:', closed)
assert.match(paused, YELLOW)
for (const other of [playing, closed]) assert.doesNotMatch(other, YELLOW)
close()
