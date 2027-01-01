/**
 * What was chosen once works by itself in the real program: the preset for anime in the folders that
 * were named and nowhere else, the wanted languages, and the wheel that goes sideways. Give it a film
 * with Japanese and English tracks: `runQuietly.ps1 -films '<film>' -steps rules.mjs`.
 */
import assert from 'node:assert/strict'
import { dirname } from 'node:path'

import { connect } from './realProgram.mjs'

const { run, rest, close } = await connect()
const invoke = (command, values) =>
  run((name, given) => window.__TAURI_INTERNALS__.invoke(name, given), command, values)
const property = (name) => invoke('engine_command', { command: ['get_property', name] })
const passed = (what) => console.log('passed:', what)

async function until(what, isTrue, seconds = 12) {
  const end = Date.now() + seconds * 1000
  while (Date.now() < end) {
    if (await isTrue().catch(() => false)) return
    await rest(200)
  }
  throw new Error(`never happened: ${what}`)
}
/** The page reads its settings at the start only, so it is begun anew with them. */
async function beginWith(changes, film) {
  await invoke('settings_change', { changes })
  await invoke('stop_playing')
  await run(() => void setTimeout(() => window.location.reload(), 50))
  await rest(2500)
  await invoke('play_files', { files: [film] })
  await until('the film plays', async () => (await property('time-pos')) > 0)
}
const chosen = async (type) =>
  (await property('track-list')).find((track) => track.type === type && track.selected)?.lang
const shaders = async () =>
  (await property('glsl-shaders')).filter((file) => file.includes('Anime4K')).length

await until('a film plays', async () => (await property('time-pos')) > 0, 15)
const film = await property('path')
const rule = { isForFolders: true, highestLines: 1440, skipsHdr: true }

const elsewhere = { anime: { ...rule, folders: ['C:\\Nowhere'] } }
await beginWith({ animePreset: 'sharp', effectRules: elsewhere, audioLanguages: ['en'] }, film)
await rest(2500)
assert.equal(await shaders(), 0, 'a film in another folder is left alone')
passed('the preset stays off outside the folders')
assert.match(await chosen('audio'), /^en/)
passed('the wanted language is heard')

const here = { anime: { ...rule, folders: [dirname(film)] } }
await beginWith({ effectRules: here, audioLanguages: ['ja'] }, film)
await until('the preset is on', async () => (await shaders()) > 0)
passed(`the preset is on inside them (${await shaders()} files)`)
assert.match(await chosen('audio'), /^(ja|jpn)/)
passed('another wanted language is heard')

await invoke('engine_command', { command: ['set_property', 'pause', true] })
const before = await property('time-pos')
await run(() => {
  const surface = document.querySelector('[class*=surface]')
  const turn = { deltaX: 120, deltaY: 0, bubbles: true, cancelable: true }
  for (let count = 0; count < 3; count += 1) surface.dispatchEvent(new WheelEvent('wheel', turn))
})
await until('the film moved', async () => Math.abs((await property('time-pos')) - before) > 1, 5)
passed(`a wheel that goes sideways moves by ${(await property('time-pos')) - before} s`)
close()
