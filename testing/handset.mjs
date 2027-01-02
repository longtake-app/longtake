/**
 * The page of the phone in several sizes, themes and languages, with a pretended PC. Nothing is cut
 * off, and everything to press is large enough for a finger. It needs `npx vite` of this project:
 * `node testing/handset.mjs http://127.0.0.1:18210`. Pictures lie in `testing/work/handset`.
 */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const PICTURES = join(import.meta.dirname, 'work/handset')
const SMALLEST_TARGET = 44
const FIRST_PORT = 18601
const TALL = [390, 844]
const scenes = [
  { name: 'play', wish: '&language=th&skip', size: TALL },
  { name: 'tracks', wish: '&language=th', size: TALL, press: 'nav button' },
  { name: 'queue', wish: '&language=en', size: TALL, press: 'nav button:last-child' },
  { name: 'aim', wish: '&language=en', size: TALL, draws: true },
  { name: 'home', wish: '&home&language=th', size: TALL },
  { name: 'over', wish: '&over', size: TALL },
  { name: 'lost', wish: '&lost&language=en', size: TALL },
  { name: 'light', wish: '&theme=daylight&language=en', size: TALL },
  { name: 'small', wish: '&language=de&skip', size: [320, 568] },
  { name: 'right', wish: '&language=ar', size: TALL },
  { name: 'wide', wish: '&language=th&skip', size: [844, 390] },
]
mkdirSync(PICTURES, { recursive: true })

/** What is cut off by the edge of the screen, or too small to be hit. */
const faults = (smallest) => {
  const shown = [...document.querySelectorAll('button, [role=slider], h1, p, output')]
  return shown
    .filter((each) => each.checkVisibility() && !each.closest('[inert]'))
    .flatMap((each) => {
      const { left, right, bottom, width, height } = each.getBoundingClientRect()
      const name = each.ariaLabel || each.textContent.trim().slice(0, 30)
      const mayScroll = each.closest('[class*=content], [class*=home]')
      const isCut = left < -1 || right > innerWidth + 1 || (!mayScroll && bottom > innerHeight + 1)
      const isPressed = each.matches('button, [role=slider]')
      const isSmall = isPressed && Math.min(width, height) < smallest - 0.5
      return [isCut && `"${name}" is cut off`, isSmall && `"${name}" is small`].filter(Boolean)
    })
}

async function look({ name, wish, size: [width, height], press, draws }, port) {
  const browser = await openBrowser(port)
  const metrics = { width, height, deviceScaleFactor: 2, mobile: true }
  await browser.ask('Emulation.setDeviceMetricsOverride', metrics)
  await browser.open(`${base}/phone.html?pretend${wish}`, 3500)
  if (press) {
    await browser.run((place) => document.querySelector(place).click(), press)
    await browser.rest(900)
  }
  if (draws) {
    const [x, y] = await browser.run(() => {
      const box = document.querySelector('[role=slider]').getBoundingClientRect()
      return [box.left + box.width * 0.2, box.top + box.height / 2]
    })
    const mouse = (type, more) =>
      browser.ask('Input.dispatchMouseEvent', { type, y, button: 'left', clickCount: 1, ...more })
    await mouse('mousePressed', { x })
    for (let step = 1; step <= 8; step += 1) await mouse('mouseMoved', { x: x + step * 18 })
    await browser.rest(900)
  }
  await browser.picture(join(PICTURES, `${name}.png`))
  const found = [...(await browser.run(faults, SMALLEST_TARGET)), ...browser.problems]
  await browser.close()
  return found.map((fault) => `${name}: ${fault}`)
}

const all = await Promise.all(scenes.map((scene, place) => look(scene, FIRST_PORT + place)))
assert.deepEqual(all.flat(), [])
console.log(`passed: the page of the phone fits in ${scenes.length} scenes`)
