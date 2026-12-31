/**
 * Every page of the panel glides to the next one, and is found where it was left:
 * `node testing/panelMoves.mjs http://127.0.0.1:18220`, with the built website served there.
 */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const PICTURES = join(import.meta.dirname, 'work/panel')
/** Fewer places than this on the way look like a jump. */
const FEWEST_PLACES = 8
mkdirSync(PICTURES, { recursive: true })
const browser = await openBrowser(18247)
const { run, rest } = browser
// Low enough that every page has something to scroll.
await browser.size(1100, 460)
await browser.open(`${base}/try/?playing=60&steady&language=en`, 2500)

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

/** Presses, and counts the places in which each moving thing is seen until it rests. */
const watch = (name, selector) =>
  run(
    async (wanted, watched) => {
      const all = [...document.querySelectorAll('button')]
      const button = all.find((each) => (each.ariaLabel || each.textContent.trim()) === wanted)
      if (!button) throw new Error(`there is no button "${wanted}"`)
      const places = new Map()
      const until = performance.now() + 700
      button.click()
      while (performance.now() < until) {
        await new Promise(requestAnimationFrame)
        for (const each of document.querySelectorAll(watched)) {
          const { transform, opacity, height, width } = getComputedStyle(each)
          const seen = places.get(each) ?? new Set()
          places.set(each, seen.add([transform, opacity, height, width].join()))
        }
      }
      return Math.max(0, ...[...places.values()].map((seen) => seen.size))
    },
    name,
    selector,
  )

const scroller = `[...document.querySelectorAll('aside *')].findLast((each) =>
  getComputedStyle(each).overflowY === 'auto' && each.clientHeight > 120)`
const scrollTo = (pixels) => run(`(top) => { (${scroller}).scrollTop = top }`, pixels)
const scrolled = () => run(`() => Math.round((${scroller}).scrollTop)`)

const PAGE = 'aside [style*="opacity"], aside [style*="transform"]'
const FOLD = 'aside [data-way]'
const moves = []
const expectMove = async (name, selector = PAGE) => {
  const places = await watch(name, selector)
  moves.push([name, places])
  assert.ok(places >= FEWEST_PLACES, `"${name}" jumps: ${places} places`)
}

await press('Settings')
await rest(600)
await scrollTo(30)
for (const name of ['Appearance', 'System', 'Playback']) await expectMove(name)
assert.equal(await scrolled(), 30)
await press('Appearance')
await rest(500)
assert.equal(await scrolled(), 0)
await scrollTo(200)

await expectMove('Queue')
assert.equal(await scrolled(), 0)
await scrollTo(150)
await browser.picture(join(PICTURES, 'queue.png'))
await expectMove('Settings')
assert.equal(await scrolled(), 200)
await expectMove('Queue')
assert.equal(await scrolled(), 150)

await expectMove('Extensions')
await browser.picture(join(PICTURES, 'extensions.png'))
await expectMove('Browse')
await expectMove('Installed')
for (const name of ['Effects', 'Scripts', 'All']) await expectMove(name, FOLD)

await expectMove('Audio and subtitles')
await expectMove('Subtitle appearance')
await browser.picture(join(PICTURES, 'appearance.png'))
await press('Close', 'aside')
await rest(900)
assert.equal(await run(() => document.querySelectorAll('aside, [class*="beside"]').length), 0)
await press('Queue')
await rest(600)
assert.equal(await scrolled(), 0)

assert.deepEqual(browser.problems, [])
await browser.close()
console.log(moves.map(([name, places]) => `${name} ${places}`).join(', '))
console.log(`passed: ${moves.length} pages and lists glide, and each is found where it was left`)
