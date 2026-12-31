/**
 * The film on the website makes no sound that nobody asked for:
 * `node testing/silence.mjs https://longtake.phu-space.com`.
 */
import assert from 'node:assert/strict'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const QUIET = 0.3
const browser = await openBrowser(18311)
const { run, rest } = browser
await browser.size(1280, 900)

const state = () =>
  run(() => {
    const page = document.querySelector('iframe')?.contentDocument ?? document
    const { muted, volume } = page.querySelector('video')
    return { muted, volume, scrolled: Math.round(scrollY) }
  })
const press = (names) =>
  run((wanted) => {
    const page = document.querySelector('iframe')?.contentDocument ?? document
    const button = [...page.querySelectorAll('button')].find((each) =>
      wanted.includes(each.ariaLabel),
    )
    if (!button) throw new Error(`there is no button ${wanted}`)
    button.click()
  }, names)

async function turnWheel(times, deltaY) {
  for (let number = 0; number < times; number += 1) {
    const wish = { type: 'mouseWheel', x: 600, y: 450, deltaX: 0, deltaY }
    await browser.ask('Input.dispatchMouseEvent', wish)
    await rest(200)
  }
  await rest(500)
}

await browser.open(`${base}/`, 3000)
await run(() => {
  document.querySelector('iframe').scrollIntoView({ block: 'center', behavior: 'instant' })
})
await rest(3500)
const before = await state()
assert.equal(before.muted, true)
await turnWheel(3, 120)
const after = await state()
assert.equal(after.muted, true, 'scrolling past switched the sound on')
assert.ok(after.scrolled > before.scrolled, 'the page did not scroll')
await turnWheel(2, -120)
await press(['Next'])
await rest(1500)
assert.equal((await state()).muted, true, 'the next film was loud')
await press(['Unmute'])
await rest(300)
const heard = await state()
assert.equal(heard.muted, false)
assert.ok(heard.volume <= QUIET, `it begins at ${heard.volume}`)
await turnWheel(2, -120)
assert.equal((await state()).volume, heard.volume, 'scrolling past changed the volume')

await browser.open(`${base}/try/?playing&language=en`, 3000)
await turnWheel(2, -120)
assert.equal((await state()).muted, true, 'the wheel switched the sound on')
await browser.close()
console.log('passed: the film is silent until its button is pressed, and quiet then')
