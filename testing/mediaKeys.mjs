/** The media keys in the real program, pressed through Windows and not on the keyboard. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

import { connect } from './realProgram.mjs'

const { run, rest, close } = await connect()
const property = (name) =>
  run(
    (wanted) =>
      window.__TAURI_INTERNALS__.invoke('engine_command', { command: ['get_property', wanted] }),
    name,
  )
const script = join(import.meta.dirname, 'mediaSessions.ps1')
const ask = (title, press) => {
  const options = ['-NoProfile', '-File', script, '-title', title]
  if (press) options.push('-press', press)
  return JSON.parse(execFileSync('powershell', options).toString() || '[]')
}
/** Windows takes a moment to know of a film. */
async function sessions(title, press = '') {
  for (let tries = 0; tries < 8; tries += 1) {
    const found = ask(title, press)
    if (found.length > 0) return found
    await rest(400)
  }
  throw new Error(`Windows does not know ${title}`)
}

await rest(3500)
const [film, ...others] = await sessions('Show - 01')
console.log(film)
assert.equal(others.length, 0, 'the engine that makes pictures stays out of it')
assert.equal(film.program, 'io.github.longtake.player')
assert.equal(Math.round(film.end), 120)
await sessions('Show - 01', 'pause')
await rest(400)
assert.equal(await property('pause'), true)
await sessions('Show - 01', 'play')
await rest(400)
assert.equal(await property('pause'), false)
await sessions('Show - 01', 'next')
await rest(1500)
assert.match(await property('path'), /Show - 02\.mkv$/)
const [next] = await sessions('Show - 02')
assert.equal(next.hasPicture, false, 'the picture of the film before is gone')
console.log('passed: the media keys pause, play and go on, and Windows shows the plain title')
close()
