/**
 * The demonstration on the first page opens when the visitor has scrolled to it, and not before:
 * `node testing/opening.mjs https://longtake.phu-space.com`.
 */
import assert from 'node:assert/strict'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv

/** What is drawn in the frame: nothing, the line of the opening, or the film. */
const state = (browser) =>
  browser.run(() => {
    const frame = document.querySelector('.try iframe')
    const { top, height } = frame.getBoundingClientRect()
    const page = frame.contentDocument
    const isOpening = Boolean(page.querySelector('[class*=scene] svg'))
    const film = page.querySelector('video')
    const middle = Math.round(((top + height / 2) / innerHeight) * 100)
    return {
      middle,
      isDrawn: page.querySelector('#application').children.length > 0,
      isOpening,
      film: film?.currentTime,
    }
  })

async function scrollThrough(width, height, port) {
  const browser = await openBrowser(port)
  await browser.size(width, height)
  await browser.open(`${base}/th/`, 3500)
  assert.equal((await state(browser)).isDrawn, false, 'it opened out of sight')
  let seen = await state(browser)
  for (let step = 0; step < 60 && !seen.isDrawn; step += 1) {
    await browser.run(() => scrollBy({ top: 40, behavior: 'instant' }))
    await browser.rest(120)
    const next = await state(browser)
    if (!next.isDrawn) seen = next
    else seen = { ...next, before: seen.middle }
  }
  assert.ok(seen.isDrawn, 'it never opened')
  assert.ok(seen.middle >= 35 && seen.middle <= 60, `it opened at ${seen.middle}% of the window`)
  assert.ok(seen.isOpening, 'the line is not drawn at the beginning')
  await browser.rest(4000)
  assert.ok((await state(browser)).film > 0, 'the film does not play')
  assert.deepEqual(browser.problems, [])
  await browser.close()
  return `${width} by ${height} at ${seen.middle}%`
}

const places = await Promise.all([scrollThrough(1240, 860, 18460), scrollThrough(400, 800, 18461)])
console.log(`passed: it opens in the middle of the window: ${places.join(', ')}`)
