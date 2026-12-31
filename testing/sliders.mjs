/**
 * A slider glides when something else sets it, and stays under the pointer while it is held:
 * `node testing/sliders.mjs http://127.0.0.1:18220`.
 */
import assert from 'node:assert/strict'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const PRESSES = 30
const FEWEST_PLACES = 8
const NEAR = 1.5
const browser = await openBrowser(18420)
await browser.size(1280, 860)
await browser.open(`${base}/try/?playing=52&steady&language=en`, 2500)
const press = (name) =>
  browser.run((wanted) => {
    const all = [...document.querySelectorAll('button')]
    all.find((each) => (each.ariaLabel || each.textContent.trim()) === wanted).click()
  }, name)

await press('Video')
await browser.rest(900)
await browser.run(async (count) => {
  const slider = document.querySelector('[role=slider][aria-label=Brightness]')
  slider.scrollIntoView({ block: 'center' })
  for (let each = 0; each < count; each += 1) {
    slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    await new Promise(requestAnimationFrame)
  }
}, PRESSES)
await browser.rest(900)

const way = await browser.run(async () => {
  const slider = document.querySelector('[role=slider][aria-label=Brightness]')
  const [fill, thumb] = slider.firstElementChild.children
  const seen = []
  const take = () => {
    const [bar, knob] = [fill.getBoundingClientRect(), thumb.getBoundingClientRect()]
    seen.push({ place: knob.left + knob.width / 2, gap: bar.left - knob.left - knob.width / 2 })
  }
  take()
  const all = [...document.querySelectorAll('aside button')]
  all.find((each) => each.textContent.trim() === 'Reset').click()
  const until = performance.now() + 700
  while (performance.now() < until) {
    await new Promise(requestAnimationFrame)
    take()
  }
  return { seen, value: slider.ariaValueNow }
})
assert.equal(way.value, '0')
const places = new Set(way.seen.map(({ place }) => Math.round(place)))
const length = way.seen.at(-1).place - way.seen[0].place
assert.ok(length > 40, `it had a way to go: ${length}`)
assert.ok(places.size >= FEWEST_PLACES, `it glides back, seen in ${places.size} places`)
assert.ok(
  way.seen.every(({ gap }) => Math.abs(gap) < NEAR),
  'the filled part stays at the knob',
)

const box = await browser.run(() => {
  const { x, y, width, height } = document
    .querySelector('[role=slider][aria-label=Brightness]')
    .getBoundingClientRect()
  return { x, y: y + height / 2, width }
})
const point = (type, share) =>
  browser.ask('Input.dispatchMouseEvent', {
    type,
    x: box.x + box.width * share,
    y: box.y,
    button: 'left',
    buttons: 1,
    clickCount: 1,
  })
await point('mousePressed', 0.5)
await point('mouseMoved', 0.8)
const held = await browser.run(async () => {
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  const slider = document.querySelector('[role=slider][aria-label=Brightness]')
  const { left, width } = slider.firstElementChild.lastElementChild.getBoundingClientRect()
  return left + width / 2
})
await point('mouseReleased', 0.8)
assert.ok(Math.abs(held - box.x - box.width * 0.8) < 3, `under the pointer: ${held}`)
assert.deepEqual(browser.problems, [])
await browser.close()
console.log(`passed: back in ${places.size} places, and under the pointer while it is held`)
