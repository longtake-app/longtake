/**
 * The bar at the top stays calm while the pointer moves over it during a film, and goes with the other
 * controls once nobody moves: `node testing/topBar.mjs http://127.0.0.1:18210`, with `npx vite` there.
 */
import assert from 'node:assert/strict'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const MOVES = 40
const browser = await openBrowser(18241)
const { ask, run, rest } = browser
await browser.size(1280, 760)
await browser.open(`${base}/?playing=52&language=en`, 3000)
await run(() => {
  window.changes = 0
  const bar = document.querySelector('header[data-shown]')
  new MutationObserver((all) => (window.changes += all.length)).observe(bar, {
    attributeFilter: ['data-shown'],
  })
})
const move = (x, y) => ask('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
const isShown = () => run(() => document.querySelector('header[data-shown]').dataset.shown)

await move(600, 300)
await rest(300)
const before = await run(() => window.changes)
for (let count = 0; count < MOVES; count += 1) {
  await move(420 + count * 6, 14 + (count % 5))
  await rest(30)
}
const changes = (await run(() => window.changes)) - before
assert.equal(changes, 0, `it came and went ${changes} times in ${MOVES} moves`)
assert.equal(await isShown(), 'true')
await rest(3200)
assert.equal(await isShown(), 'false', 'it goes when nobody moves')
await move(500, 20)
await rest(300)
assert.equal(await isShown(), 'true', 'and comes back at the first move')
await browser.close()
console.log('passed: the bar at the top is calm under the pointer')
