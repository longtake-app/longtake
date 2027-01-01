/** One film out of the scenes, small enough for the website, and when each of them begins. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { format } from 'prettier'

import { convert, PROJECT, settings, WORK } from './places.mjs'

const TARGET = join(PROJECT, 'website/clip')
const FRAMES_PER_SECOND = 60
/** The camera is a little late with its first pictures. */
const SPARE_SECONDS = 0.15
const { scenes, fadeSeconds, posterSecond, smallWidth, quality } = settings
const round = (seconds) => Number(seconds.toFixed(2))

function planOf(times) {
  const lengths = scenes.map((scene) => times[scene].until - times[scene].from - SPARE_SECONDS)
  const cuts = scenes.map((scene, place) => {
    const { from, until } = times[scene]
    const part = `trim=${from + SPARE_SECONDS}:${until},setpts=PTS-STARTPTS`
    const form = `settb=1/${FRAMES_PER_SECOND},format=yuv420p`
    return `[${place}]fps=${FRAMES_PER_SECOND},${part},${form}[scene${place}]`
  })
  const starts = [0]
  let [end, last] = [lengths[0], 'scene0']
  for (let place = 1; place < scenes.length; place += 1) {
    const offset = end - fadeSeconds
    const fade = `xfade=transition=fade:duration=${fadeSeconds}:offset=${offset}`
    cuts.push(`[${last}][scene${place}]${fade}[joined${place}]`)
    last = `joined${place}`
    starts.push(round(offset + fadeSeconds / 2))
    end = offset + lengths[place]
  }
  return { filter: cuts.join(';'), last, film: { starts, duration: round(end) } }
}

function joinLanguage(language) {
  const times = JSON.parse(readFileSync(join(WORK, `${language}-times.json`), 'utf8'))
  const { filter, last, film } = planOf(times)
  const files = scenes.flatMap((scene) => ['-i', join(WORK, `${language}-${scene}.mp4`)])
  const whole = join(WORK, `${language}-whole.mkv`)
  const target = (kind) => join(TARGET, `${language}.${kind}`)
  const often = ['-g', String(FRAMES_PER_SECOND * 2)]
  const picture = ['-c:v', 'h264_nvenc', '-cq', String(quality.whole)]
  convert([...files, '-filter_complex', filter, '-map', `[${last}]`, ...picture, whole])
  const modern = ['-c:v', 'libsvtav1', '-preset', '5', '-crf', String(quality.webm), ...often]
  convert(['-i', whole, ...modern, '-pix_fmt', 'yuv420p10le', target('webm')])
  const usual = ['-c:v', 'libx264', '-preset', 'slow', '-crf', String(quality.mp4), ...often]
  const small = ['-vf', `scale=${smallWidth}:-2`, ...usual, '-pix_fmt', 'yuv420p']
  convert(['-i', whole, ...small, '-movflags', '+faststart', target('mp4')])
  const still = ['-frames:v', '1', '-quality', String(quality.poster)]
  convert(['-ss', String(posterSecond), '-i', whole, ...still, target('webp')])
  return film
}

export async function joinScenes(languages) {
  mkdirSync(TARGET, { recursive: true })
  const films = Object.fromEntries(languages.map((each) => [each, joinLanguage(each)]))
  const moments = await format(JSON.stringify({ scenes, ...films }), { parser: 'json' })
  writeFileSync(join(TARGET, 'moments.json'), moments)
}
