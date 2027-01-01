/**
 * Fetches the open films of the Blender Studio that the website shows, and makes them small enough
 * for it: `npm run website:film`, once. Needs ffmpeg. The result is not kept in git.
 */
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { setTimeout as rest } from 'node:timers/promises'
import { promisify } from 'node:util'

import film from './film.json' with { type: 'json' }

const start = promisify(execFile)
const FRAMES_PER_SECOND = 24
const TOO_MANY = 429
const ORIGINALS = join(import.meta.dirname, 'originals')
const READY = join(import.meta.dirname, 'ready')
const headers = { 'User-Agent': 'longtake-website/1.0' }

async function fetchOnce(address, name, tries = 3) {
  const file = join(ORIGINALS, name)
  if (existsSync(file)) return file
  const answer = await fetch(address, { headers })
  const patience = Number(answer.headers.get('retry-after'))
  if (answer.status === TOO_MANY && patience > 0 && tries > 1) {
    console.log(`the archive wants a rest of ${patience} seconds`)
    await answer.body?.cancel()
    await rest((patience + 5) * 1000)
    return fetchOnce(address, name, tries - 1)
  }
  if (!answer.ok) throw new Error(`${address} answered ${answer.status}`)
  writeFileSync(file, Buffer.from(await answer.arrayBuffer()))
  return file
}

const convert = (options) => start('ffmpeg', ['-v', 'error', '-y', ...options])

const makeFilm = (original, folder) => {
  const every = String(film.keyframeEverySeconds * FRAMES_PER_SECOND)
  const picture = ['-vf', `scale=${film.width}:-2`, '-c:v', 'libsvtav1', '-preset', '6']
  const rate = ['-b:v', film.videoBitrate, '-g', every, '-svtav1-params', 'film-grain=6:lp=6']
  const sound = ['-c:a', 'libopus', '-b:a', film.audioBitrate, '-ac', '2']
  return convert(['-i', original, ...picture, ...rate, ...sound, join(folder, 'film.webm')])
}

const makeStills = (original, folder) => {
  const picture = `fps=1/${film.stillEverySeconds},scale=${film.stillWidth}:-2`
  const names = join(folder, 'stills', '%d.jpg')
  return convert(['-i', original, '-vf', picture, '-start_number', '0', '-q:v', '5', names])
}

const makeCover = (original, folder, second) => {
  const size = ['-vf', `scale=${film.coverWidth}:-2`, '-q:v', '4', '-frames:v', '1']
  return convert(['-ss', String(second), '-i', original, ...size, join(folder, 'cover.jpg')])
}

async function prepare({ name, source, coverAt, isForClipOnly }) {
  const folder = join(READY, name)
  if (isForClipOnly && existsSync(join(folder, 'cover.jpg'))) return
  if (existsSync(join(folder, 'film.webm'))) return
  mkdirSync(join(folder, 'stills'), { recursive: true })
  const original = await fetchOnce(source, `${name}${extname(source)}`)
  if (isForClipOnly) return makeCover(original, folder, coverAt)
  await Promise.all([makeStills(original, folder), makeCover(original, folder, coverAt)])
  // Last, because it says that all of this film is there.
  await makeFilm(original, folder)
  console.log(`${name} is ready`)
}

/** What fills the frame of the demonstration until the visitor has scrolled to it: twice as wide as
    high, as the frame is. */
async function makeWaiting({ film: name, second, width, quality }) {
  const file = join(READY, 'waiting.webp')
  if (existsSync(file)) return
  const { source } = film.films.find((each) => each.name === name)
  const original = await fetchOnce(source, `${name}${extname(source)}`)
  const size = ['-vf', `crop=ih*2:ih,scale=${width}:-2`, '-quality', String(quality)]
  await convert(['-ss', String(second), '-i', original, ...size, '-frames:v', '1', file])
}

mkdirSync(ORIGINALS, { recursive: true })
// One after the other: the archive refuses those who ask for much at once.
for (const each of film.films) await prepare(each)
await makeWaiting(film.waiting)
console.log(`the films are in ${READY}`)
