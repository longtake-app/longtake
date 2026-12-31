/**
 * Goes through every page of the installer's window in every language, with nothing being installed:
 * `node testing/setup.mjs http://127.0.0.1:18210 [folder for pictures]`.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { openBrowser } from './ownBrowser.mjs'

const [, , base, pictures] = process.argv
const read = (file) => JSON.parse(readFileSync(join(import.meta.dirname, '..', file), 'utf8'))
const { window: size, languages } = read('config/setup.json')
const books = Object.fromEntries(
  languages.map((code) => [code, read(`languages/setup/${code}.json`)]),
)
const LONGEST_MILLISECONDS = 16000

async function open(port, query, language = 'en') {
  const browser = await openBrowser(port)
  await browser.size(size.width, size.height)
  await browser.open(`${base}/setup.html?language=${language}&${query}`, 300)
  await until(browser, () => document.querySelector('h1') !== null, 'the page is drawn')
  await browser.rest(700)
  const press = (words) =>
    browser.run((wanted) => {
      const all = [...document.querySelectorAll('button:not(:disabled)')]
      const found = all.find((each) => each.innerText.trim().split('\n')[0] === wanted)
      if (!found) throw new Error(`there is no button "${wanted}"`)
      found.click()
    }, words)
  const take = (name) => pictures && browser.picture(join(pictures, `setup-${name}.png`))
  const title = () => browser.run(() => [...document.querySelectorAll('h1')].at(-1)?.innerText)
  const close = async () => {
    assert.deepEqual(
      browser.problems.filter((each) => !each.includes('favicon')),
      [],
    )
    await browser.close()
  }
  return { ...browser, press, take, title, close, book: books[language] }
}

async function until(browser, isTrue, name, ...values) {
  const began = Date.now()
  while (!(await browser.run(isTrue, ...values))) {
    assert.ok(Date.now() - began < LONGEST_MILLISECONDS, `in time: ${name}`)
    await browser.rest(100)
  }
}
const untilTitle = (browser, wanted) =>
  until(browser, (each) => document.querySelector('h1')?.innerText === each, wanted, wanted)

/** What stands outside the window, over the logo or on two lines where one is meant. */
const misplaced = (browser) =>
  browser.run(() => {
    const [logo] = document.querySelectorAll('main svg[data-filled]')
    const edge = logo.getBoundingClientRect().right
    const isBeside = document.querySelector('main').dataset.stage !== 'working'
    const all = [...document.querySelectorAll('section *')].filter((each) => {
      const box = each.getBoundingClientRect()
      if (box.width < 2 || each.closest('[data-hidden=true]')) return false
      const isOut = box.right > innerWidth - 14 || box.bottom > innerHeight - 12 || box.top < 46
      const isTall =
        /H1|BUTTON/.test(each.tagName) && box.height > 47 && !each.querySelector('strong')
      return isOut || isTall || (isBeside && box.left < edge)
    })
    return all.map((each) => `${each.tagName} ${each.textContent.slice(0, 30)}`)
  })

/** Every picture of the work: the number only rises, and the line is drawn along with it. */
const watch = (browser) =>
  browser.run(async (longest) => {
    const [numbers, lines, ends] = [[], new Set(), performance.now() + longest]
    const main = document.querySelector('main')
    while (main.dataset.stage !== 'end' && performance.now() < ends) {
      await new Promise(requestAnimationFrame)
      const number = document.querySelector('section > strong')
      if (number) numbers.push(parseInt(number.innerText, 10))
      lines.add(
        [...document.querySelectorAll('svg path[style]')]
          .map((e) => e.style.strokeDasharray)
          .join(),
      )
    }
    return {
      rises: numbers.every((n, at) => !at || n >= numbers[at - 1]),
      last: numbers.at(-1),
      lines: lines.size,
    }
  }, LONGEST_MILLISECONDS)

async function whole(port, query, language, name, button, end, isFilled) {
  const browser = await open(port, query, language)
  await browser.take(`${name}-asked`)
  await browser.press(browser.book[button].replace('{version}', '').trim())
  await browser.rest(200)
  const { rises, last, lines } = await watch(browser)
  assert.ok(rises && last === 100 && lines > 60, `${name}: ${rises} ${last} ${lines}`)
  await browser.rest(700)
  assert.equal(await browser.title(), browser.book[end])
  const filled = await browser.run(() => document.querySelector('[data-filled]').dataset.filled)
  assert.equal(filled, String(isFilled), name)
  await browser.take(`${name}-done`)
  await browser.close()
}

async function cancelled(port, query, name, milliseconds, end) {
  const browser = await open(port, query)
  await browser.press(browser.book[name === 'update' ? 'older.main' : 'fresh.main'])
  await browser.rest(milliseconds)
  await browser.take(`${name}-working`)
  assert.deepEqual(await misplaced(browser), [], `${name}, working`)
  await browser.press(browser.book['work.cancel'])
  await untilTitle(browser, browser.book[end])
  await browser.rest(500)
  await browser.press(browser.book['end.cancelled.other'])
  await browser.rest(800)
  assert.equal(
    await browser.title(),
    browser.book[name === 'update' ? 'older.title' : 'fresh.title'],
  )
  await browser.close()
}

async function byDefault(port) {
  const browser = await open(port, 'standing=fresh&engine', 'th')
  await browser.run(
    (name) => document.querySelector(`[aria-label="${name}"]`).click(),
    browser.book['option.default'],
  )
  await browser.press(browser.book['fresh.main'])
  await untilTitle(browser, browser.book['end.asDefault.title'])
  await browser.rest(500)
  await browser.press(browser.book['end.asDefault.main'])
  await browser.rest(2600)
  await browser.take('default')
  await untilTitle(browser, browser.book['end.chosen.title'])
  await browser.close()
}

async function refused(port) {
  const browser = await open(port, 'standing=older&fails=running')
  await browser.press(browser.book['older.main'])
  await untilTitle(browser, browser.book['running.title'])
  await browser.rest(500)
  await browser.take('running')
  await browser.press(browser.book['running.main'])
  await untilTitle(browser, browser.book['end.update.title'])
  await browser.close()
}

async function everyPage(port, language) {
  const browser = await openBrowser(port)
  await browser.size(size.width, size.height)
  const found = []
  const queries = ['fresh', 'fresh&engine', 'fresh&byhand', 'older', 'same', 'newer', 'uninstall']
  for (const query of queries) {
    await browser.open(`${base}/setup.html?language=${language}&standing=${query}`, 300)
    await until(browser, () => document.querySelector('h1') !== null, query)
    await browser.rest(600)
    found.push(...(await misplaced(browser)).map((each) => `${query}: ${each}`))
    if (pictures)
      await browser.picture(join(pictures, `setup-${language}-${query.replace('&', '-')}.png`))
  }
  assert.deepEqual(found, [], language)
  await browser.close()
}

const works = [
  () => whole(18500, 'standing=fresh', 'en', 'fresh', 'fresh.main', 'end.install.title', true),
  () => whole(18501, 'standing=older', 'th', 'older', 'older.main', 'end.update.title', true),
  () => whole(18502, 'standing=same', 'ja', 'same', 'same.repair', 'end.repair.title', true),
  () =>
    whole(
      18503,
      'standing=uninstall',
      'ko',
      'uninstall',
      'uninstall.main',
      'end.uninstall.title',
      false,
    ),
]
const others = [
  () => cancelled(18504, 'standing=fresh', 'fresh', 4600, 'end.cancelled.title'),
  () => cancelled(18505, 'standing=older', 'update', 1300, 'end.kept.title'),
  () => byDefault(18506),
  () => refused(18507),
]
for (const group of [works, others]) await Promise.all(group.map((each) => each()))
await Promise.all(languages.map((language, place) => everyPage(18510 + place, language)))
console.log(
  `passed: ${works.length + others.length} ways through, and 7 pages in ${languages.length} languages`,
)
