/**
 * The list of languages lies above everything of each page, wide and on a phone, and so does the
 * list of places to download from on the first page:
 * `node testing/languageMenu.mjs https://longtakeplayer.com`.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const site = JSON.parse(readFileSync(join(import.meta.dirname, '../website/site.json'), 'utf8'))
const SIZES = [
  [1280, 800],
  [390, 800],
]
const SETTLED = 900
const UNFOLDED = 500
const browser = await openBrowser(18239)

/** What a pointer would meet at several points of each entry of a list instead of it. */
const covered = (where) => {
  return [...document.querySelectorAll(where)].flatMap((link) => {
    const { left, top, width, height } = link.getBoundingClientRect()
    if (width === 0) return [`${link.textContent} is not there`]
    return [0.1, 0.5, 0.9]
      .map((share) => document.elementFromPoint(left + width * share, top + height / 2))
      .filter((met) => !link.contains(met))
      .map((met) => `${link.textContent} is behind ${met?.tagName}.${met?.className}`)
  })
}

const problems = []
for (const [width, height] of SIZES) {
  await browser.size(width, height)
  await browser.open(base, SETTLED)
  await browser.run(() => document.querySelector('.download summary').click())
  await browser.rest(UNFOLDED)
  const hidden = await browser.run(covered, '.download li > *')
  problems.push(...hidden.map((each) => `places to download from at ${width}: ${each}`))
  for (const page of site.pages) {
    await browser.open(`${base}/${page === 'index' ? '' : `${page}/`}`, SETTLED)
    await browser.run(() => document.querySelector('.languages summary').click())
    await browser.rest(UNFOLDED)
    for (const each of await browser.run(covered, '.languages a'))
      problems.push(`${page} at ${width}: ${each}`)
  }
}
await browser.close()
assert.deepEqual(problems, [])
console.log(`passed: both lists lie above ${site.pages.length} pages in ${SIZES.length} sizes`)
