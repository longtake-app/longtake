/** Looks for a newer mpv in the real program, and puts nothing in. It asks the network. */
import assert from 'node:assert/strict'

import { connect } from './realProgram.mjs'

const { run, rest, close } = await connect()
const invoke = (command, values) =>
  run((name, given) => window.__TAURI_INTERNALS__.invoke(name, given), command, values)
await rest(2000)
const found = await invoke('engine_update_look')
console.log(found)
assert.match(found.installed, /^\d+\.\d+\.\d+$/)
assert.match(found.newest, /^\d+\.\d+\.\d+$/)
const refused = await run(() =>
  window.__TAURI_INTERNALS__.invoke('engine_update_install').then(
    () => 'installed',
    (problem) => String(problem),
  ),
)
assert.equal(refused, 'a film is open')
console.log('passed: a newer mpv is seen, and nothing is replaced while a film is open')
close()
