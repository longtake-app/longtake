/**
 * What is pressed can still be read: each button and link of the website, touched by a finger and met
 * by a pointer, in light and in dark: `node testing/touching.mjs https://longtakeplayer.com`.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const site = JSON.parse(readFileSync(join(import.meta.dirname, '../website/site.json'), 'utf8'))
const PRESSED = 'main a, main button, .top a, .bottom a, summary'
/** WCAG 1.4.3 asks for 4.5; large words need 3. */
const LEAST_CONTRAST = 4.5
const FIRST_PORT = 18531
const WAYS = [
  { name: 'a finger', hover: 'none', mobile: true, width: 390 },
  { name: 'a pointer', hover: 'hover', mobile: false, width: 1280 },
]
const LOOKS = ['light', 'dark']

/** The words against what lies behind them, as it is when every transition has ended. */
function unreadable(where, least) {
  const numbersOf = (colour) => (colour.match(/[\d.]+/g) ?? []).map(Number)
  const lightOf = (colour) => {
    const [red, green, blue] = numbersOf(colour).map((each) => {
      const share = each / 255
      return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  const isSolid = (colour) => (numbersOf(colour)[3] ?? 1) === 1
  const behind = (element) => {
    for (let each = element; each; each = each.parentElement) {
      const { backgroundColor, backgroundImage, backgroundSize } = getComputedStyle(each)
      const swept = backgroundImage.match(/rgba?\([^)]+\)/)
      if (swept && backgroundSize.startsWith('100%')) return swept[0]
      if (isSolid(backgroundColor)) return backgroundColor
    }
    return 'rgb(255, 255, 255)'
  }
  return [...document.querySelectorAll(where)]
    .filter((each) => each.innerText?.trim() && each.offsetWidth > 0)
    .flatMap((each) => {
      const lights = [lightOf(getComputedStyle(each).color), lightOf(behind(each))]
      const contrast = (Math.max(...lights) + 0.05) / (Math.min(...lights) + 0.05)
      const words = each.innerText.trim().split('\n')[0]
      return contrast < least ? [`"${words}" has a contrast of ${contrast.toFixed(1)}`] : []
    })
}

async function press(browser) {
  const { root } = await browser.ask('DOM.getDocument', { depth: 0 })
  const wish = { nodeId: root.nodeId, selector: PRESSED }
  const { nodeIds } = await browser.ask('DOM.querySelectorAll', wish)
  const forcedPseudoClasses = ['hover', 'active']
  for (const nodeId of nodeIds) {
    await browser.ask('CSS.forcePseudoState', { nodeId, forcedPseudoClasses })
  }
  return nodeIds.length
}

async function look(way, scheme, port) {
  const browser = await openBrowser(port)
  await Promise.all(['DOM.enable', 'CSS.enable'].map((name) => browser.ask(name)))
  const { width, mobile } = way
  const metrics = { width, height: 900, deviceScaleFactor: 1, mobile }
  await browser.ask('Emulation.setDeviceMetricsOverride', metrics)
  await browser.ask('Emulation.setTouchEmulationEnabled', { enabled: mobile })
  const features = [
    { name: 'prefers-color-scheme', value: scheme },
    { name: 'prefers-reduced-motion', value: 'reduce' },
  ]
  await browser.ask('Emulation.setEmulatedMedia', { features })
  const found = []
  let count = 0
  for (const page of site.pages) {
    await browser.open(`${base}/${page === 'index' ? '' : `${page}/`}`, 1200)
    const isSo = await browser.run((hover) => matchMedia(`(hover: ${hover})`).matches, way.hover)
    assert.ok(isSo, `the page believes that it is met by ${way.name}`)
    count += await press(browser)
    await browser.rest(300)
    const problems = await browser.run(unreadable, PRESSED, LEAST_CONTRAST)
    found.push(...problems.map((each) => `${page}, ${way.name}, ${scheme}: ${each}`))
  }
  await browser.close()
  assert.ok(count > site.pages.length, 'there is something to press')
  return found
}

const looks = WAYS.flatMap((way) => LOOKS.map((scheme) => [way, scheme]))
const all = await Promise.all(looks.map(([way, scheme], at) => look(way, scheme, FIRST_PORT + at)))
assert.deepEqual(all.flat(), [])
console.log(`passed: what is pressed can be read on ${site.pages.length} pages, in both looks`)
