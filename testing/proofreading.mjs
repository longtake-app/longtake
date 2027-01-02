/**
 * Somebody points at texts in the app, suggests other words and sends them; another person agrees.
 * It writes into the database, so it is for the one of this PC only (`wrangler dev`):
 * `node testing/proofreading.mjs http://127.0.0.1:18221`, and a folder for pictures if wanted.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { openBrowser } from './ownBrowser.mjs'

const [, , base, pictures] = process.argv
assert.match(new URL(base).hostname, /^(127\.0\.0\.1|localhost)$/, 'never on the real website')
const LANGUAGE = 'fr'
const WORDS = `Essai ${Date.now()}`
const book = JSON.parse(readFileSync(join(import.meta.dirname, `../languages/${LANGUAGE}.json`)))
const LONGEST_WAITS = 40

async function visit(port, width) {
  const browser = await openBrowser(port)
  await browser.size(width, 1000)
  await browser.open(`${base}/proofread/?language=${LANGUAGE}`, 4000)
  const text = (part) =>
    browser.run((name) => {
      const place = document.querySelector(`[data-part="${name}"]`)
      return place.hidden ? '' : place.textContent
    }, part)
  const press = (place) => browser.run((where) => document.querySelector(where).click(), place)
  async function waitFor(part, wanted) {
    for (let wait = 0; wait < LONGEST_WAITS; wait += 1) {
      if ((await text(part)).includes(wanted)) return
      await browser.rest(250)
    }
    assert.fail(`${part} says "${await text(part)}" and not "${wanted}"`)
  }
  /** As a finger would, in the middle of what has this label inside the app. */
  async function point(label) {
    const [x, y] = await browser.run((wanted) => {
      const frame = document.querySelector('.proofread-stage iframe')
      frame.scrollIntoView({ block: 'end', behavior: 'instant' })
      const inside = frame.contentDocument
      const found = [...inside.querySelectorAll('[aria-label]')].find(
        (each) => each.ariaLabel.startsWith(wanted) && each.checkVisibility(),
      )
      const [outer, inner] = [frame.getBoundingClientRect(), found.getBoundingClientRect()]
      const scale = outer.width / inside.documentElement.clientWidth
      const middle = [inner.left + inner.width / 2, inner.top + inner.height / 2]
      return [outer.left + middle[0] * scale, outer.top + middle[1] * scale]
    }, label)
    await browser.press(x, y)
    await browser.rest(400)
  }
  const type = (part, words) =>
    browser.run(
      (name, wanted) => {
        const field = document.querySelector(`[data-part="${name}"]`)
        field.value = wanted
        field.dispatchEvent(new Event('input', { bubbles: true }))
      },
      part,
      words,
    )
  return { browser, text, press, waitFor, point, type }
}

const frameOpacity = () => {
  const { contentDocument: inside } = document.querySelector('.proofread-stage iframe')
  return inside.querySelector('[data-pointing=held]').style.opacity
}
const inApp = (words) =>
  document
    .querySelector('.proofread-stage iframe')
    .contentDocument.documentElement.outerHTML.includes(words)

/** Every answer takes as long as it does far away from the server. */
const slowDown = () => {
  const { fetch } = globalThis
  globalThis.fetch = async (...wish) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    return fetch(...wish)
  }
}
const saving = () => {
  const button = document.querySelector('.proofread-card .is-saving')
  const reach = (place) => getComputedStyle(document.querySelector(place)).pointerEvents
  const row = button?.parentElement.getBoundingClientRect()
  return {
    words: button?.textContent,
    person: reach('[data-part="person"]'),
    others: reach('.walk button'),
    isInside: row && button.getBoundingClientRect().right <= row.right + 1,
  }
}
const SAVING = { words: 'Saving', person: 'auto', others: 'none', isInside: true }

const first = await visit(18561, 1400)
await first.point(book['control.settings'])
assert.equal(await first.text('name'), 'control.settings', 'the text that was pointed at')
assert.equal(await first.text('now'), book['control.settings'])
await first.browser.rest(900)
assert.equal(await first.browser.run(frameOpacity), '1', 'the line around it stays')
await first.press('[data-do="wrong"]')
await first.type('yours', WORDS)
await first.browser.rest(400)
assert.ok(await first.browser.run(inApp, WORDS), 'the app shows what is being written')
await first.type('yours', `${WORDS} {name}`)
await first.press('.proofread-card [type="submit"]')
assert.notEqual(await first.text('problem'), '', 'a placeholder that does not belong there')
await first.type('yours', WORDS)
await first.type('credit', 'Example')
await first.browser.run(slowDown)
await first.press('.proofread-card [type="submit"]')
await first.browser.rest(300)
assert.deepEqual(await first.browser.run(saving), SAVING, 'the button says that it is saving')
if (pictures) await first.browser.picture(join(pictures, 'saving-wide.png'))
await first.press('[data-do="next"]')
assert.equal(await first.text('name'), 'control.settings', 'nothing else is pressed meanwhile')
await first.waitFor('message', 'Thank you')
assert.equal((await first.browser.run(saving)).words, undefined, 'and it ends')
assert.ok(!(await first.browser.run(inApp, WORDS)), 'the app shows what it really says again')

const second = await visit(18562, 390)
await second.point(book['control.settings'])
assert.equal(await second.text('name'), 'control.settings', 'on a telephone as well')
const isBelowApp = () => {
  const [app, card] = ['.proofread-stage', '.proofread-card'].map((each) =>
    document.querySelector(each).getBoundingClientRect(),
  )
  return card.top >= app.bottom - 1 && card.top < innerHeight / 2
}
await second.browser.rest(900)
assert.ok(await second.browser.run(isBelowApp), 'the answer comes into sight below the app')
assert.ok((await second.text('suggestions')).includes(WORDS), 'others see the suggestion')
await second.browser.run(slowDown)
await second.browser.run((words) => {
  const rows = [...document.querySelectorAll('[data-part="suggestions"] li')]
  rows
    .find((row) => row.textContent.includes(words))
    .querySelector('button')
    .click()
}, WORDS)
await second.browser.rest(300)
assert.deepEqual(await second.browser.run(saving), SAVING, 'on a telephone as well')
if (pictures) await second.browser.picture(join(pictures, 'saving-narrow.png'))
await second.waitFor('message', 'Thank you')
assert.match(await second.text('suggestions'), /Agree: 2/)

const refused = await fetch(`${base}/api/translations`, {
  method: 'POST',
  headers: { Origin: base },
  body: JSON.stringify({ language: LANGUAGE, name: 'control.settings', text: 'x' }),
})
assert.equal(refused.status, 401, 'nobody writes without a pass')
for (const { browser } of [first, second]) {
  assert.deepEqual(browser.problems, [])
  await browser.close()
}
console.log('passed: texts are pointed at, tried, suggested, agreed with, and kept')
