/** A line glides over one picture and uncovers the other: what an effect does, before and after. */
import { join } from 'node:path'

import { convert, settings, WORK } from './places.mjs'

const FRAMES_PER_SECOND = 60
const SOFT = (share) => `(${share})*(${share})*(3-2*(${share}))`
/** From the right edge over most of the picture, then back to where both halves are seen. */
const WAY = [
  { from: 0.5, until: 1.7, start: 1, end: 0.22 },
  { from: 2.2, until: 3.1, start: 0.22, end: 0.5 },
]

/** Where the line stands, as a share of the width, written for ffmpeg. */
function placeOfLine() {
  const parts = WAY.map(({ from, until, start, end }) => {
    const share = `clip((T-${from})/${until - from},0,1)`
    return `(${end - start})*${SOFT(share)}`
  })
  return `(1+${parts.join('+')})`
}

export function wipe(language) {
  const pictures = [0, 1].map((place) => join(WORK, `${language}-sharp-${place}.png`))
  const seconds = String(settings.drawn.wipeSeconds)
  const line = `W*${placeOfLine()}`
  const mix = `if(lt(abs(X-${line}),2),255,if(gte(X,${line}),B,A))`
  const even = 'crop=trunc(iw/2)*2:trunc(ih/2)*2,format=gbrp'
  const inputs = pictures.flatMap((file) => [
    ...['-loop', '1', '-framerate', String(FRAMES_PER_SECOND), '-t', seconds],
    ...['-i', file],
  ])
  const filter = `[0]${even}[before];[1]${even}[after];[before][after]blend=all_expr='${mix}'`
  const picture = ['-c:v', 'h264_nvenc', '-cq', '10', '-pix_fmt', 'yuv420p']
  convert([...inputs, '-filter_complex', filter, ...picture, join(WORK, `${language}-sharp.mp4`)])
  return { from: 0, until: settings.drawn.wipeSeconds }
}
