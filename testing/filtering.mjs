/**
 * Choosing a kind in the store moves the rows and nothing else:
 * `node testing/filtering.mjs https://longtake.phu-space.com`.
 */
import assert from 'node:assert/strict'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const browser = await openBrowser(18380)
await browser.size(1240, 900)
await browser.open(`${base}/th/extensions/`, 2500)

/** The parts of the picture that move while `kind` is being chosen. */
const choose = (kind) =>
  browser.run(async (wanted) => {
    document.querySelector(`.kinds button[value="${wanted}"]`).click()
    const moving = new Set()
    const until = performance.now() + 700
    while (performance.now() < until) {
      await new Promise(requestAnimationFrame)
      for (const { effect } of document.getAnimations()) {
        const isMove = effect
          .getKeyframes()
          .some(({ transform }) => transform && transform !== 'none')
        if (isMove && effect.pseudoElement?.startsWith('::view-transition')) {
          moving.add(effect.pseudoElement)
        }
      }
    }
    const shown = [...document.querySelectorAll('.cards > li')].filter((card) => !card.hidden)
    const isLeft = document.documentElement.classList.contains('changes-list')
    return {
      moving: [...moving],
      kinds: [...new Set(shown.map((card) => card.dataset.kind))],
      isLeft,
    }
  }, kind)

let rows = 0
for (const kind of ['panel', 'script', 'effect', '']) {
  const { moving, kinds, isLeft } = await choose(kind)
  const others = moving.filter((part) => !part.includes('(card-') && !part.includes('(root)'))
  assert.deepEqual(others, [], `more than the rows moves for "${kind}"`)
  assert.equal(isLeft, false)
  if (kind) assert.deepEqual(kinds, [kind])
  rows += moving.length
}
assert.ok(rows > 0, 'no row glides')
assert.deepEqual(browser.problems, [])
await browser.close()
console.log(`passed: only rows move when another kind is chosen, ${rows} of them`)
