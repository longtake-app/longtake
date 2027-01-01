/** One film out of the scenes, small enough for the website, and when each of them begins. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { format } from 'prettier'

import { convert, PROJECT, settings, WORK } from './places.mjs'
import { wipe } from './wipe.mjs'

const TARGET = join(PROJECT, 'website/clip')
const FRAMES_PER_SECOND = 60
/** The camera is a little late with its first pictures. */
const SPARE_SECONDS = 0.15
const { clips, pictureSize, fadeSeconds, posterSecond, smallWidth, quality } = settings
const round = (seconds) => Number(seconds.toFixed(2))

function planOf(scenes, times) {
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

/** Small enough for the website, for browsers of today and of former years, and one picture. */
export function publish(clip, language, whole) {
  const target = (kind) => join(TARGET, `${clip}-${language}.${kind}`)
  const often = ['-g', String(FRAMES_PER_SECOND * 2)]
  const modern = ['-c:v', 'libsvtav1', '-preset', '5', '-crf', String(quality.webm), ...often]
  convert(['-i', whole, ...modern, '-pix_fmt', 'yuv420p10le', target('webm')])
  const usual = ['-c:v', 'libx264', '-preset', 'slow', '-crf', String(quality.mp4), ...often]
  const small = ['-vf', `scale=${smallWidth}:-2`, ...usual, '-pix_fmt', 'yuv420p']
  convert(['-i', whole, ...small, '-movflags', '+faststart', target('mp4')])
  const still = ['-frames:v', '1', '-quality', String(quality.poster)]
  convert(['-ss', String(posterSecond[clip]), '-i', whole, ...still, target('webp')])
}

/** What is known of the other clips stays. */
export async function writeMoments(moments) {
  const file = join(TARGET, 'moments.json')
  const held = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  const text = await format(JSON.stringify({ ...held, ...moments }), { parser: 'json' })
  writeFileSync(file, text)
}

function joinClip(clip, language, times) {
  const scenes = clips[clip]
  const { filter, last, film } = planOf(scenes, times)
  const files = scenes.flatMap((scene) => ['-i', join(WORK, `${language}-${scene}.mp4`)])
  const whole = join(WORK, `${clip}-${language}-whole.mkv`)
  const picture = ['-c:v', 'h264_nvenc', '-cq', String(quality.whole)]
  convert([...files, '-filter_complex', filter, '-map', `[${last}]`, ...picture, whole])
  publish(clip, language, whole)
  return film
}

export async function joinScenes(languages) {
  mkdirSync(TARGET, { recursive: true })
  const moments = Object.fromEntries(
    Object.entries(clips).map(([clip, scenes]) => [clip, { scenes, ...pictureSize }]),
  )
  for (const language of languages) {
    const filmed = JSON.parse(readFileSync(join(WORK, `${language}-times.json`), 'utf8'))
    const times = { ...filmed, sharp: wipe(language) }
    for (const clip of Object.keys(clips)) {
      moments[clip][language] = joinClip(clip, language, times)
    }
  }
  await writeMoments(moments)
}
