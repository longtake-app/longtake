/**
 * Everything comes from where it belongs and stands where it was asked for:
 * `node testing/directions.mjs http://127.0.0.1:18220`, with the built website served there.
 */
import assert from 'node:assert/strict'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
/** So near counts as the same place, and so far as a way that can be seen. */
const [NEAR, FAR] = [4, 8]
const problems = []
let count = 0
const expect = (what, isTrue, seen) => {
  count += 1
  if (!isTrue) problems.push(`${what}: ${JSON.stringify(seen)}`)
}

/** Does something, and follows the last element of `selector` from its first picture to its last. */
const follow = (browser, act, value, selector, milliseconds = 800) =>
  browser.run(
    async (code, given, wanted, time) => {
      const old = new Set(document.querySelectorAll(wanted))
      const box = (element) => {
        const { x, y, width, height } = element.getBoundingClientRect()
        return { x, y, width, height, light: Number(getComputedStyle(element).opacity) }
      }
      const button = new Function('value', `return (${code})(value)`)(given)
      const from = button?.getBoundingClientRect().toJSON()
      const start = performance.now()
      let [first, last, steps] = [null, null, 0]
      while (performance.now() - start < time) {
        await new Promise(requestAnimationFrame)
        const all = [...document.querySelectorAll(wanted)]
        const element = all.findLast((each) => !old.has(each)) ?? all.at(-1)
        if (!element) continue
        const now = box(element)
        first ??= now
        if (last && Math.hypot(now.x - last.x, now.y - last.y, now.height - last.height) > 0.2)
          steps += 1
        last = now
      }
      return {
        from,
        first,
        last,
        steps,
        right: first && first.x - last.x,
        down: first && first.y - last.y,
      }
    },
    String(act),
    value,
    selector,
    milliseconds,
  )

const press = ([name, place = 'body']) => {
  const all = [...document.querySelectorAll(`${place} button`)]
  const found = all.find((each) => (each.ariaLabel || each.textContent.trim()) === name)
  if (!found) throw new Error(`there is no button "${name}"`)
  found.click()
  return found
}
/** Without giving the button back, which does not fit through the wire. */
const tap = (browser, target) => browser.run(`(value) => void (${press})(value)`, target)
const PAGE =
  'aside [style*="opacity"]:has(> [class*=page]), aside [style*="transform"]:has(> [class*=page])'
const middle = ({ x, width }) => x + width / 2

async function inTheProgram() {
  const browser = await openBrowser(18450)
  await browser.size(1280, 820)
  await browser.open(`${base}/try/?playing=52&steady&language=en`, 3000)
  const go = (name, place, selector, time) => follow(browser, press, [name, place], selector, time)
  const comes = async (what, name, place, side) => {
    const seen = await go(name, place, PAGE)
    expect(
      what,
      Math.sign(seen.right) === side && Math.abs(seen.right) > FAR && seen.steps > 6,
      seen,
    )
    await browser.rest(200)
  }
  const panel = await go('Settings', 'body', 'aside')
  expect('the panel comes from the right edge', panel.right > 200 && panel.steps > 15, panel)
  await comes('a later page of the settings comes from the right', 'Appearance', 'aside', 1)
  await comes('the last one as well', 'System', 'aside', 1)
  await comes('an earlier one comes from the left', 'Playback', 'aside', -1)
  await comes('a tab further left comes from the left', 'Queue', 'aside nav', -1)
  await comes('a tab further right comes from the right', 'Extensions', 'aside nav', 1)
  await comes('to browse is a step to the right', 'Browse', 'aside', 1)
  await comes('and back to the left', 'Installed', 'aside', -1)
  await comes('to the first tab goes left', 'Audio and subtitles', 'aside nav', -1)
  const beside = await go('Subtitle appearance', 'aside', '[class*=beside]', 1000)
  expect(
    'the preview comes out from behind the panel',
    beside.right > 100 && beside.steps > 10,
    beside,
  )
  const back = await follow(
    browser,
    () => document.querySelector('aside [class*=back]').click(),
    null,
    PAGE,
  )
  expect('back is a step to the left', back.right < -FAR, back)

  await tap(browser, ['Settings', 'aside nav'])
  await browser.rest(500)
  await tap(browser, ['Appearance', 'aside'])
  await browser.rest(500)
  const list = await follow(
    browser,
    () => {
      const button = document.querySelector('aside button[aria-expanded]')
      button.click()
      return button
    },
    null,
    'aside [class*=choice] [data-way=down]',
  )
  const isBelow = Math.abs(list.last.y - (list.from.y + list.from.height)) < NEAR
  expect(
    'a list opens downwards from its button',
    isBelow && list.first.height < 60 && list.steps > 8,
    list,
  )
  const sheet = await follow(
    browser,
    () =>
      [...document.querySelectorAll('aside button')]
        .find((each) => /shortcut/i.test(each.textContent))
        .click(),
    null,
    'dialog[open]',
  )
  const isCentred = Math.abs(middle(sheet.last) - 640) < NEAR
  expect('a sheet rises into the middle', sheet.down > FAR && isCentred && sheet.steps > 10, sheet)
  await tap(browser, ['Close', 'dialog[open]'])
  await browser.rest(500)
  await tap(browser, ['Close', 'aside'])
  await browser.rest(700)

  const speeds = await go('Playback speed', 'body', '[class*=speedList]')
  const isOver = Math.abs(middle(speeds.last) - middle(speeds.from)) < NEAR
  const isAbove = speeds.last.y + speeds.last.height <= speeds.from.y
  expect('the speeds rise above their button', isOver && isAbove && speeds.down > 2, speeds)
  await tap(browser, ['Playback speed'])
  await browser.rest(300)
  await underThePointer(browser)
  await browser.close()
}

/** What follows the pointer: the words of a button, and the picture of the seek bar. */
async function underThePointer(browser) {
  const move = (x, y) => browser.ask('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
  const boxOf = (selector) =>
    browser.run(
      (wanted) => document.querySelector(wanted)?.getBoundingClientRect().toJSON(),
      selector,
    )
  for (const name of ['Pause', 'Queue', 'Full screen']) {
    const button = await boxOf(`[class*=dock] button[aria-label="${name}"]`)
    if (!button) continue
    await move(middle(button), button.y + button.height / 2)
    await browser.rest(900)
    const tip = await browser.run(() => {
      const all = [...document.querySelectorAll('[class*=tip], [popover]')]
      const shown = all.findLast((each) => each.getBoundingClientRect().width > 10)
      return shown?.getBoundingClientRect().toJSON()
    })
    const isInside = tip && tip.x >= 0 && tip.right <= 1280
    const isOver = tip && Math.abs(middle(tip) - middle(button)) < 60 && tip.bottom <= button.y + 2
    expect(`the words of "${name}" stand above it`, isInside && isOver, { tip, button })
  }
  const bar = await boxOf('[role=slider][aria-valuetext*="/"]')
  for (const share of [0.002, 0.3, 0.5, 0.998]) {
    const x = bar.x + bar.width * share
    await move(x, bar.y + bar.height / 2)
    await browser.rest(600)
    const card = await boxOf('[class*=place] > [class*=card]')
    const isInside = card && card.x >= 0 && card.right <= 1280
    const isAtPointer = card && x >= card.x - 1 && x <= card.right + 1
    const isInMiddle = share < 0.1 || share > 0.9 || Math.abs(middle(card) - x) < NEAR
    expect(`the picture at ${share * 100}% of the film`, isInside && isAtPointer && isInMiddle, {
      card,
      x,
    })
  }
}

async function mirrored() {
  const browser = await openBrowser(18451)
  await browser.size(1280, 820)
  await browser.open(`${base}/try/?playing=52&steady&language=ar`, 3000)
  await browser.run(() => [...document.querySelectorAll('[class*=dock] button')].at(-2).click())
  await browser.rest(700)
  for (const [place, side] of [
    [2, -1],
    [0, 1],
  ]) {
    const act = (at) => {
      const tab = document.querySelectorAll('aside [role=radio]')[at]
      tab.click()
      return tab
    }
    const seen = await follow(browser, act, place, PAGE)
    const others = await browser.run(() =>
      [...document.querySelectorAll('aside [role=radio]')]
        .slice(0, 3)
        .map((each) => each.getBoundingClientRect().x),
    )
    const isMirrored = others[0] > others[2]
    expect(`right to left: page ${place}`, isMirrored && Math.sign(seen.right) === side, {
      seen,
      others,
    })
    await browser.rest(300)
  }
  await browser.close()
}

async function onTheWebsite() {
  const browser = await openBrowser(18452)
  await browser.size(1240, 860)
  await browser.open(`${base}/th/`, 2500)
  const menu = await follow(
    browser,
    () => {
      const button = document.querySelector('.languages summary')
      button.click()
      return button
    },
    null,
    '.languages ul',
  )
  const isBelow = menu.last.y >= menu.from.y + menu.from.height - 1
  const isAtEdge = Math.abs(menu.last.x + menu.last.width - (menu.from.x + menu.from.width)) < NEAR
  expect('the languages come down from their button', menu.down < -2 && isBelow && isAtEdge, menu)
  const circle = await browser.run(async () => {
    const button = document.querySelector('.look')
    const { left, top, width, height } = button.getBoundingClientRect()
    button.click()
    for (let picture = 0; picture < 60; picture += 1) {
      await new Promise(requestAnimationFrame)
      const spread = document
        .getAnimations()
        .flatMap(({ effect }) => effect.getKeyframes())
        .find(({ clipPath }) => clipPath?.startsWith('circle(0'))
      if (spread) return { path: spread.clipPath, x: left + width / 2, y: top + height / 2 }
    }
    return null
  })
  const [, x, y] = /at ([\d.]+)px ([\d.]+)px/.exec(circle?.path ?? '') ?? []
  expect(
    'the other look spreads from its button',
    Math.hypot(x - circle?.x, y - circle?.y) < NEAR,
    circle,
  )
  await browser.close()
}

await Promise.all([inTheProgram(), mirrored(), onTheWebsite()])
for (const each of problems) console.error(`PROBLEM ${each}`)
assert.equal(problems.length, 0)
console.log(
  `passed: ${count} things come from where they belong and stand where they were asked for`,
)
