/**
 * Every button of the dock stays inside it, however wide the window is. It needs `npx vite`:
 * `node testing/dockWidths.mjs http://127.0.0.1:18210`.
 */
import assert from 'node:assert/strict'

import applicationConfiguration from '../config/application.json' with { type: 'json' }
import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const FIRST_PORT = 18680
const { minimumWidth } = applicationConfiguration.window
const WIDEST = 1400
const STEP = 12
const HEIGHT = 600
/** Longer than the movement with which a button leaves. */
const GLIDE = 380

/** How far the last button is from the edge of the dock. */
const spaceLeft = () => {
  const dock = document.querySelector('[class*=dock]')
  const shown = [...dock.querySelectorAll('button')].filter((each) =>
    each.checkVisibility({ visibilityProperty: true }),
  )
  const last = Math.max(...shown.map((each) => each.getBoundingClientRect().right))
  return Math.round(dock.getBoundingClientRect().right - last)
}

/** Each goes through a share of the widths, from the narrow ones to the wide ones. */
const PARTS = 4
const count = Math.ceil((WIDEST - minimumWidth) / STEP / PARTS)
async function look(part) {
  const browser = await openBrowser(FIRST_PORT + part)
  const first = minimumWidth + part * count * STEP
  await browser.size(first, HEIGHT)
  await browser.open(`${base}/?playing=100&steady&language=en`)
  const faults = []
  for (let width = first; width < first + count * STEP; width += STEP) {
    await browser.size(width, HEIGHT)
    await browser.rest(GLIDE)
    const space = await browser.run(spaceLeft)
    if (space < 0) faults.push(`${width} pixels: ${-space} too many`)
  }
  await browser.close()
  return faults
}

const faults = await Promise.all(Array.from({ length: PARTS }, (_nothing, part) => look(part)))
assert.deepEqual(faults.flat(), [])
console.log('every button of the dock is inside it')
