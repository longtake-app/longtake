/**
 * Presses everything in the demonstration of the website and says what is not there or breaks:
 * `node testing/demonstration.mjs https://longtakeplayer.com`, or the address of `wrangler dev`.
 */
import assert from 'node:assert/strict'
import { join } from 'node:path'

import { openBrowser } from './ownBrowser.mjs'
import { nextButton, PICTURES, pressAll } from './pressing.mjs'

const [, , base] = process.argv
/** Each page of the side menu has a browser of its own, so many at the same time. */
const AT_ONCE = 4
const FIRST_PORT = 18501

/** The panels of extensions are pages of their own: each says something, and answers a press. */
const inPanels = [
  ['sleep-timer', 'Sleep timer', '10 min'],
  ['bookmarks', 'Bookmarks', 'Add'],
  ['on-screen-clock', 'On-screen clock', null],
]

const browser = await openBrowser()
const { run, rest, problems } = browser
const pressed = []

const page = (wishes) => `${base}/try/?language=en&steady&${wishes}`
const panelButtons = 'aside nav button'
await browser.size(1280, 760)

await browser.open(page('playing'))
const names = await run(
  (where) => [...document.querySelectorAll(where)].map((each) => each.ariaLabel),
  '[class*=dock] button[aria-pressed]',
)
await run(() => [...document.querySelectorAll('[class*=dock] button')].at(-2).click())
await rest(700)
const panels = await run(
  (where) => [...document.querySelectorAll(where)].map((each) => each.ariaLabel),
  panelButtons,
)
/** The settings have sections, and to press the next one would leave the one before unlooked at. */
const SECTIONS = ['Playback', 'Appearance', 'System', 'Advanced']
const pressSection = (wanted) =>
  [...document.querySelectorAll('aside [role=radio]')]
    .find((each) => each.textContent.trim() === wanted)
    .click()

async function pressPanel({ position, section }, port) {
  const own = await openBrowser(port)
  const label = [panels[position], section].filter(Boolean).join(', ')
  await own.size(1280, 760)
  await own.open(page('playing'), 1500)
  await own.run(() => [...document.querySelectorAll('[class*=dock] button')].at(-2).click())
  await own.rest(500)
  await own.run((where, at) => document.querySelectorAll(where)[at].click(), panelButtons, position)
  await own.rest(1200)
  if (section) await own.run(pressSection, section)
  await own.rest(section ? 500 : 0)
  await own.picture(join(PICTURES, `panel-${label.replace(/\W+/g, '-')}.png`))
  pressed.push(await pressAll(own, 'aside [class*=page]', label, section ? SECTIONS : []))
  problems.push(...own.problems.map((problem) => `${label}: ${problem}`))
  await own.close()
}
const ofExtensions = inPanels.map(([, name]) => name)
const waiting = panels.flatMap((name, position) => {
  if (ofExtensions.includes(name)) return []
  return name === 'Settings' ? SECTIONS.map((section) => ({ position, section })) : [{ position }]
})
async function pressPanels(port) {
  while (waiting.length > 0) await pressPanel(waiting.shift(), port)
}
const allPanels = Promise.all(
  Array.from({ length: AT_ONCE }, (_none, place) => pressPanels(FIRST_PORT + place)),
)

await browser.open(page('playing'), 1500)
pressed.push(await pressAll(browser, '[class*=dock]', 'the controls'))
/** What does not fit into the rows of the side menu lies behind its last button. */
async function openTab(name) {
  const press = (wanted) => {
    const nameOf = (each) => (each.ariaLabel || each.innerText).trim()
    const found = [...document.querySelectorAll('button')].filter((each) => nameOf(each) === wanted)
    const tab = found.find((each) => each.closest('nav, [role=menu], [class*=menu]')) ?? found[0]
    tab?.click()
    return Boolean(tab)
  }
  const inRows = (wanted) =>
    [...document.querySelectorAll('aside nav button')].some((each) => each.ariaLabel === wanted)
  if (!(await run(inRows, name))) {
    await run(press, 'More')
    await rest(500)
  }
  if (!(await run(press, name))) problems.push(`the side menu has no ${name}`)
}
await browser.open(page('playing'), 1500)
await run(() => [...document.querySelectorAll('[class*=dock] button')].at(-3).click())
await rest(900)
await run(() => {
  const switches = [...document.querySelectorAll('aside article [role=switch]')].slice(0, 3)
  for (const each of switches) if (each.ariaChecked !== 'true') each.click()
})
await rest(600)
for (const [extension, name, button] of inPanels) {
  await openTab(name)
  await rest(2500)
  const textOf = () => browser.runInFrame(`/${extension}/`, () => document.body.innerText.trim())
  const before = await textOf().catch((problem) => problem.message)
  if (button) {
    await browser.runInFrame(
      `/${extension}/`,
      (name) => [...document.querySelectorAll('button')].find((b) => b.innerText === name)?.click(),
      button,
    )
    await rest(700)
  }
  const after = await textOf().catch(() => '')
  await browser.picture(join(PICTURES, `extension-${extension}.png`))
  const isWell =
    before.length > 0 && !/does not exist/.test(before) && (!button || after !== before)
  if (!isWell) problems.push(`the panel of ${extension} says "${before}", then "${after}"`)
  else pressed.push(`${extension}: answers`)
}

const onFirstPage = []
for (let isDone = false; !isDone;) {
  await browser.open(page('nothing'), 900)
  if (onFirstPage.length === 0) await browser.picture(join(PICTURES, 'welcome.png'))
  const name = await nextButton(browser, 'main', onFirstPage)
  if (name) onFirstPage.push(name)
  await rest(name ? 500 : 0)
  isDone = name === null
}
pressed.push(`the first page: ${onFirstPage.join(', ')}`)

await allPanels
console.log(pressed.join('\n'))
console.log(`panels: ${names.length} in the dock, ${panels.join(', ')}`)
const found = [...new Set(problems)]
for (const problem of found) console.error(`PROBLEM ${problem}`)
await browser.close()
assert.equal(found.length, 0)
console.log('passed: nothing is missing and nothing breaks')
