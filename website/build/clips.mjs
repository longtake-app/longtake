/** The films of the program on the first page, recorded by `testing/clip/record.mjs`. */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { PROJECT, read, readData } from './files.mjs'
import { escape, fill } from './template.mjs'

const MARK_LENGTH = 10

/** Another one for another film: browsers keep it for days, and must not keep an old one. */
function markOf(name) {
  const film = readFileSync(join(PROJECT, `website/clip/${name}.webm`))
  return createHash('sha256').update(film).digest('hex').slice(0, MARK_LENGTH)
}

/** What a film shows, and the seconds at which each part begins and ends. */
function stepsOf(moments, language, words) {
  const { scenes, [language]: film } = moments
  const steps = scenes.map((scene, place) => {
    const [from, until] = [film.starts[place], film.starts[place + 1] ?? film.duration]
    const times = `data-from="${from}" data-until="${until}"`
    return `<li><button type="button" ${times}>${escape(words[`clip.${scene}`])}</button></li>`
  })
  return steps.join('\n    ')
}

export function clipOf(clip, language, words) {
  const moments = readData('website/clip/moments.json')[clip]
  return fill(read('website/parts/clip.html'), {
    clip,
    language,
    width: moments.width,
    height: moments.height,
    mark: markOf(`${clip}-${language}`),
    label: escape(words['clip.label']),
    play: escape(words['clip.play']),
    pause: escape(words['clip.pause']),
    steps: stepsOf(moments, language, words),
  })
}
