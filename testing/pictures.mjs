/**
 * Takes the pictures of `docs/pictures` anew from the demonstration, for the readme, the website and
 * the listings: `node testing/pictures.mjs http://127.0.0.1:18220`, with the built website there.
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const FOLDER = join(import.meta.dirname, '../docs/pictures')
const SHARPNESS = 1.5
const [WIDE, NARROW] = [1280, 900]
const HEIGHT = 760
const PANEL = 392
const browser = await openBrowser(18247)
const { ask, run, rest } = browser

const size = (width) =>
  ask('Emulation.setDeviceMetricsOverride', {
    width,
    height: HEIGHT,
    deviceScaleFactor: SHARPNESS,
    mobile: false,
  })
const press = (name, place = '') =>
  run(
    (wanted, where) => {
      const all = [...document.querySelectorAll(`${where} button`)]
      const found = all.find((each) => (each.ariaLabel || each.textContent.trim()) === wanted)
      if (!found) throw new Error(`there is no button "${wanted}"`)
      found.click()
    },
    name,
    place,
  )

/** The whole window, or the part of it that something takes. */
async function take(name, clip) {
  const { data } = await ask('Page.captureScreenshot', clip && { clip: { ...clip, scale: 1 } })
  writeFileSync(join(FOLDER, `${name}.png`), Buffer.from(data, 'base64'))
}

await size(WIDE)
await browser.open(`${base}/try/?language=en`, 3000)
await take('welcome')
await browser.open(`${base}/try/?playing=52&steady&language=en`, 3000)
await take('player')
await press('Audio and subtitles')
await rest(900)
await take('tracks')
// The next scene moves too fast for a clear picture.
await press('Pause')
await press('Extensions')
await rest(700)
await press('Browse', 'aside')
await rest(1500)
await take('extensions')

await run(() => {
  const cards = [...document.querySelectorAll('aside article')]
  const card = cards.find((each) => each.textContent.includes('Go to time'))
  ;[...card.querySelectorAll('button')].at(-1).click()
})
await rest(1500)
const frame = await run(() => {
  const { x, y, width, height } = document.querySelector('dialog[open]').getBoundingClientRect()
  return { x, y, width, height }
})
await take('question', frame)

// So narrow that the preview stands in the panel itself.
await size(NARROW)
await browser.open(`${base}/try/?playing=52&steady&language=en`, 3000)
await press('Audio and subtitles')
await rest(700)
await press('Subtitle appearance')
await rest(1200)
await take('subtitles', { x: NARROW - PANEL, y: 0, width: PANEL, height: HEIGHT })
console.log(`six pictures of ${WIDE} by ${HEIGHT}, at ${SHARPNESS} times`)
await browser.close()
