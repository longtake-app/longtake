/**
 * The clip at the front plays by itself, stops when asked, leads to each of its parts, and stands
 * still for those who want little motion: `node testing/firstClip.mjs https://longtakeplayer.com`.
 */
import assert from 'node:assert/strict'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv

const state = (browser) =>
  browser.run(() => {
    const film = document.querySelector('.clip video')
    const steps = [...document.querySelectorAll('.clip li button')]
    const { bottom } = film.getBoundingClientRect()
    return {
      time: film.currentTime,
      isPaused: film.paused,
      isMuted: film.muted,
      step: steps.findIndex((each) => each.hasAttribute('aria-current')),
      count: steps.length,
      isInFirstView: bottom <= innerHeight,
    }
  })
const press = (browser, place) =>
  browser.run((selector) => document.querySelector(selector).click(), place)

async function look(path, port) {
  const browser = await openBrowser(port)
  await browser.size(1440, 900)
  await browser.open(`${base}${path}`, 2500)
  const first = await state(browser)
  assert.ok(first.time > 0 && !first.isPaused, 'it plays by itself')
  assert.ok(first.isMuted, 'without a sound')
  assert.ok(first.isInFirstView, 'it is seen whole before anybody scrolls')
  for (let place = 1; place <= first.count; place += 1) {
    await press(browser, `.clip li:nth-child(${place}) button`)
    await browser.rest(700)
    assert.equal((await state(browser)).step, place - 1, `part ${place} is shown`)
  }
  await press(browser, '.clip-frame button')
  await browser.rest(200)
  assert.ok((await state(browser)).isPaused, 'it stops when asked')
  assert.deepEqual(browser.problems, [])
  const features = [{ name: 'prefers-reduced-motion', value: 'reduce' }]
  await browser.ask('Emulation.setEmulatedMedia', { features })
  await browser.open(`${base}${path}`, 1500)
  assert.ok((await state(browser)).isPaused, 'it stands still for who wants little motion')
  await browser.close()
}

await Promise.all([look('/', 18491), look('/th/', 18492)])
console.log('passed: the clip at the front plays, stops and leads to each of its parts')
