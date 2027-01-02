/**
 * A folder that the history leaves out, with the real mpv: nothing of its film stays on the disk, and
 * once it is taken back the same film is remembered again.
 * `powershell -NoProfile -File testing/runQuietly.ps1 -steps unrecorded.mjs -folder data-unrecorded`
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { env } from 'node:process'

import { connect } from './realProgram.mjs'

const WORK = join(import.meta.dirname, 'work')
const FILMS = join(WORK, 'films')
const FILM = join(FILMS, 'Show - 01.mkv')
const DATA = env.LONGTAKE_DATA_FOLDER
const PLACE = 60
const { run, rest, close } = await connect()
const invoke = (command, values = {}) =>
  run((...wish) => window.__TAURI_INTERNALS__.invoke(...wish), command, values)
const engine = (...command) => invoke('engine_command', { command })
const choose = (changes) => invoke('settings_change', { changes })

const filesIn = (folder) => (existsSync(folder) ? readdirSync(folder) : [])
/** mpv keeps the places of all films here, under the checksum of their ways and their folders. */
const nameOf = (way) => createHash('md5').update(way).digest('hex').toUpperCase()
const ways = [FILM]
while (dirname(ways[0]) !== ways[0]) ways.unshift(dirname(ways[0]))
const names = ways.map(nameOf)
const remembered = () =>
  filesIn(join(env.LOCALAPPDATA, 'mpv/watch_later')).filter((name) => names.includes(name))
const pictures = () => filesIn(join(DATA, 'history-pictures'))
const written = () => {
  const file = join(DATA, 'history.json')
  return existsSync(file) ? readFileSync(file, 'utf8') : ''
}

async function until(what, isTrue) {
  for (let tries = 0; tries < 60; tries += 1) {
    if (await isTrue().catch(() => false)) return
    await rest(250)
  }
  throw new Error(`never happened: ${what}`)
}

async function watch() {
  await invoke('play_files', { files: [FILM] })
  await until('the film is open', async () => (await engine('get_property', 'time-pos')) !== null)
  await engine('seek', PLACE, 'absolute')
  await until('it is there', async () => (await engine('get_property', 'time-pos')) >= PLACE)
  await engine('set_property', 'pause', true)
  // As a hand over the seek bar does.
  await run(async (seconds) => {
    const picture = new Image()
    picture.src = `http://picture.localhost/moment?seconds=${seconds}`
    await picture.decode()
  }, PLACE)
  await rest(1500)
  await invoke('stop_playing')
}

await invoke('history_forget', { identifier: null })
// With a mpv.conf of its own, so that nothing is read or written where the person keeps theirs.
await choose({ usesPersonalConfiguration: false, unrecordedFolders: [FILMS.toUpperCase()] })
await watch()
assert.deepEqual(await invoke('history_list'), [])
assert.ok(!written().includes('Show'), 'the file of the history')
assert.deepEqual([remembered(), pictures()], [[], []])
assert.ok(!filesIn(DATA).some((name) => name.endsWith('.jpg')), 'nor a picture of the seek bar')
console.log('a film of a folder that is left out leaves nothing on the disk')

await choose({ unrecordedFolders: [] })
await watch()
assert.equal((await invoke('history_list')).length, 1)
assert.ok(written().includes('Show') && pictures().length === 1)
assert.ok(remembered().includes(nameOf(FILM)), 'mpv remembers the place')
console.log('without it the film, its picture and its place are remembered')

await choose({ unrecordedFolders: [FILMS] })
assert.deepEqual(await invoke('history_list'), [])
await watch()
assert.deepEqual(remembered(), [], 'the place from before is gone as well')
console.log('left out later, it is gone from the list, and mpv forgets its place')
await choose({ unrecordedFolders: [] })
close()
