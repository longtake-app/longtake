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

// For the page that explains the phone, which is read in the language of the page.
const PHONE = { en: 'Phone remote', th: 'รีโมทบนโทรศัพท์' }
for (const [language, button] of Object.entries(PHONE)) {
  await browser.open(`${base}/try/?language=${language}`, 3000)
  await press(button)
  await rest(1500)
  const panel = { x: NARROW - PANEL, y: 0, width: PANEL, height: HEIGHT }
  await take(`phone-panel-${language}`, panel)

  // The phone on the first page is joined to the player beside it, and is shown small there.
  await ask('Emulation.setDeviceMetricsOverride', {
    width: WIDE,
    height: HEIGHT,
    deviceScaleFactor: 2 * SHARPNESS,
    mobile: false,
  })
  await browser.open(`${base}/${language === 'en' ? '' : `${language}/`}`, 3000)
  const remote = await run(async () => {
    const phone = document.querySelector('.try .phone iframe')
    phone.scrollIntoView({ block: 'center', behavior: 'instant' })
    const rest = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))
    await rest(6000)
    // With its sound.
    phone.contentDocument.querySelector('button[aria-pressed="true"]')?.click()
    await rest(3000)
    const { x, y, width, height } = phone.getBoundingClientRect()
    return { x: x + scrollX, y: y + scrollY, width, height }
  })
  await take(`phone-remote-${language}`, remote)
  await size(NARROW)
}
console.log(`ten pictures of ${WIDE} by ${HEIGHT}, at ${SHARPNESS} times`)
await browser.close()
