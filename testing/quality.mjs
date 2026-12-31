/** What the panel says of a 10-bit film with six channels of FLAC, in the real program. */
import assert from 'node:assert/strict'

import { capture, connect } from './realProgram.mjs'

const { run, rest, close } = await connect()
const invoke = (command, values) =>
  run((name, given) => window.__TAURI_INTERNALS__.invoke(name, given), command, values)
const property = (name) => invoke('engine_command', { command: ['get_property', name] })
await rest(1500)
// Twelve seconds long: it would be over before a slow start has been read.
await invoke('engine_command', { command: ['set_property', 'loop-file', 'inf'] })
await rest(1000)
await run(() => document.querySelector('[class*=marks]').click())
await rest(1500)
const read = () => run(() => document.querySelector('aside').innerText)
let panel = await read()
const expected = ['3840 × 1600', 'HEVC · 10-bit', 'FLAC', '5.1']
const isWhole = () => /Mbps|kbps/.test(panel) && expected.every((each) => panel.includes(each))
// mpv knows the bit rate of the picture only after some seconds of it, and the rest not at once.
for (let tries = 0; tries < 20 && !isWhole(); tries += 1) {
  await rest(500)
  panel = await read()
}
const marks = await run(() => document.querySelector('[class*=marks]').textContent)
capture('real-quality')
console.log(marks, '|', panel.split('\n').filter(Boolean).slice(0, 34).join(' / '))
console.log(await property('video-params'), await property('audio-params'))
for (const wanted of expected) {
  assert.ok(panel.includes(wanted), wanted)
}
assert.match(panel, /Mbps|kbps/)
console.log('passed: the panel tells the quality of picture and sound')
close()
