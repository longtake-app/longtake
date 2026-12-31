/**
 * Fetches the open films of the Blender Studio that the website shows, and makes them small enough
 * for it: `npm run website:film`, once. Needs ffmpeg. The result is not kept in git.
 */
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { promisify } from 'node:util'

import film from './film.json' with { type: 'json' }

const start = promisify(execFile)
const FRAMES_PER_SECOND = 24
const PAUSE_BETWEEN_REQUESTS = 5000
const ORIGINALS = join(import.meta.dirname, 'originals')
const READY = join(import.meta.dirname, 'ready')
const FILE_PAGE = 'https://commons.wikimedia.org/wiki/Special:FilePath/'
const headers = { 'User-Agent': 'longtake-website/1.0' }

async function fetchOnce(address, name) {
  const file = join(ORIGINALS, name)
  if (existsSync(file)) return file
  const answer = await fetch(address, { headers })
  if (!answer.ok) throw new Error(`${address} answered ${answer.status}`)
  writeFileSync(file, Buffer.from(await answer.arrayBuffer()))
  return file
}

const convert = (options) => start('ffmpeg', ['-v', 'error', '-y', ...options])

const makeFilm = (original) => {
  const every = String(film.keyframeEverySeconds * FRAMES_PER_SECOND)
  const picture = ['-vf', `scale=${film.width}:-2`, '-c:v', 'libsvtav1', '-preset', '6']
  const rate = ['-b:v', film.videoBitrate, '-g', every, '-svtav1-params', 'film-grain=6:lp=6']
  const sound = ['-c:a', 'libopus', '-b:a', film.audioBitrate, '-ac', '2']
  return convert(['-i', original, ...picture, ...rate, ...sound, join(READY, 'film.webm')])
}

const makeStills = (original) => {
  const picture = `fps=1/${film.stillEverySeconds},scale=${film.stillWidth}:-2`
  const names = join(READY, 'stills', '%d.jpg')
  return convert(['-i', original, '-vf', picture, '-start_number', '0', '-q:v', '5', names])
}

async function makeCover([name, title]) {
  const original = await fetchOnce(FILE_PAGE + encodeURIComponent(title), `cover-${name}`)
  await pause(PAUSE_BETWEEN_REQUESTS)
  const size = ['-vf', `scale=${film.coverWidth}:-2`, '-q:v', '4', '-frames:v', '1']
  await convert(['-i', original, ...size, join(READY, `${name}.jpg`)])
}

mkdirSync(ORIGINALS, { recursive: true })
mkdirSync(join(READY, 'stills'), { recursive: true })
const original = await fetchOnce(film.source, 'spring.webm')
// One after the other: the archive refuses those who ask for much at once.
for (const cover of Object.entries(film.covers)) await makeCover(cover)
await Promise.all([makeFilm(original), makeStills(original)])
console.log(`the films are in ${READY}`)
