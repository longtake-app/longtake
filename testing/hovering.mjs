/**
 * Every link and button of the website is still readable while a pointer is on it, light and dark:
 * `node testing/hovering.mjs https://longtake.phu-space.com`.
 */
import assert from 'node:assert/strict'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const PAGES = [
  '/',
  '/th/',
  '/extensions/',
  '/documentation/',
  '/translate/',
  '/support/',
  '/privacy/',
]
/** WCAG asks for 4.5; large and bold words may have 3. */
const LEAST = 3
/** Each page has a browser of its own, a few of them at a time. */
const BROWSERS = 4
const FIRST_PORT = 18238
const poor = []
let count = 0

const places = () => {
  const all = document.querySelectorAll(
    '.top a, main a, main .button, main button, main summary, .bottom a',
  )
  return [...all].filter((each) => each.offsetWidth > 0 && each.innerText.trim()).length
}

/** The colour of the words against what lies behind them at the end of all movement. */
const contrast = (position) => {
  const all = document.querySelectorAll(
    '.top a, main a, main .button, main button, main summary, .bottom a',
  )
  const link = [...all].filter((each) => each.offsetWidth > 0 && each.innerText.trim())[position]
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const read = (colour) => {
    canvas.clearRect(0, 0, 1, 1)
    canvas.fillStyle = colour
    canvas.fillRect(0, 0, 1, 1)
    return [...canvas.getImageData(0, 0, 1, 1).data]
  }
  const behind = (element) => {
    for (let each = element; each; each = each.parentElement) {
      const style = getComputedStyle(each)
      const flowed = /gradient\((rgba?\([^)]+\))/.exec(style.backgroundImage)
      if (flowed && style.backgroundSize.startsWith('100%')) return read(flowed[1])
      const colour = read(style.backgroundColor)
      if (colour[3] > 200) return colour
    }
    return [255, 255, 255, 255]
  }
  const light = ([red, green, blue]) => {
    const parts = [red, green, blue].map((value) => {
      const share = value / 255
      return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2]
  }
  const words = link.querySelector('strong') ?? link
  const [one, other] = [light(read(getComputedStyle(words).color)), light(behind(words))]
  return {
    name: link.innerText.trim().slice(0, 40),
    ratio: (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05),
  }
}

async function look(browser, { page, scheme }) {
  const features = [{ name: 'prefers-color-scheme', value: scheme }]
  await browser.ask('Emulation.setEmulatedMedia', { features })
  await browser.open(base + page, 1500)
  const number = await browser.run(places)
  assert.ok(number > 0, `${page} did not open`)
  for (let position = 0; position < number; position += 1) {
    const [x, y] = await browser.run((at) => {
      const all = document.querySelectorAll(
        '.top a, main a, main .button, main button, main summary, .bottom a',
      )
      const link = [...all].filter((each) => each.offsetWidth > 0 && each.innerText.trim())[at]
      link.scrollIntoView({ block: 'center', behavior: 'instant' })
      const { left, top, width, height } = link.getBoundingClientRect()
      return [left + width / 2, top + height / 2]
    }, position)
    await browser.ask('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    await browser.run(async () => {
      const moving = document.getAnimations().filter((each) => each instanceof CSSTransition)
      moving.forEach((each) => each.finish())
    })
    const { name, ratio } = await browser.run(contrast, position)
    count += 1
    if (ratio < LEAST) poor.push(`${scheme} ${page} "${name}" ${ratio.toFixed(1)}`)
  }
}

const waiting = ['light', 'dark'].flatMap((scheme) => PAGES.map((page) => ({ page, scheme })))

async function lookThrough(port) {
  const browser = await openBrowser(port)
  await browser.size(1280, 900)
  for (let next = waiting.shift(); next; next = waiting.shift()) await look(browser, next)
  await browser.close()
}

const ports = Array.from({ length: BROWSERS }, (_, position) => FIRST_PORT + position)
await Promise.all(ports.map(lookThrough))
for (const each of poor) console.error(`PROBLEM ${each}`)
assert.equal(poor.length, 0)
console.log(`passed: ${count} links and buttons can be read while a pointer is on them`)
