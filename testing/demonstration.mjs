/**
 * Presses everything in the demonstration of the website and says what is not there or breaks:
 * `node testing/demonstration.mjs https://longtake.phu-space.com`, or the address of `wrangler dev`.
 */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const PICTURES = join(import.meta.dirname, 'work/demonstration')
/** These lead away from the page: the program itself would close or start again. */
const LEADS_AWAY = ['Close', 'Minimize', 'Restart to update', 'Project page', 'awesome-mpv']
mkdirSync(PICTURES, { recursive: true })

const browser = await openBrowser()
const { run, rest, problems } = browser
const pressed = []

/** Everything that can be pressed and seen inside `place` and has not been pressed there yet. */
const nextButton = (place, known) =>
  run(
    (where, done, avoided) => {
      const all = [...document.querySelectorAll(`${where} button:not(:disabled)`)]
      const nameOf = (each) => each.ariaLabel || each.textContent.trim()
      const found = all.find((each) => {
        const name = nameOf(each)
        const isShown = each.offsetWidth > 0 && getComputedStyle(each).visibility !== 'hidden'
        return isShown && name && !done.includes(name) && !avoided.includes(name)
      })
      found?.click()
      return found ? nameOf(found) : null
    },
    place,
    known,
    LEADS_AWAY,
  )

/** A question or a list that opened: it lies within the window, and is closed again. */
async function lookAtDialog(name) {
  const box = await run(() => {
    const dialog = document.querySelector('dialog[open]')
    if (!dialog) return null
    const { top, left, bottom, right } = dialog.getBoundingClientRect()
    const isInside = top >= 0 && left >= 0 && bottom <= innerHeight && right <= innerWidth
    return { isInside, isWide: dialog.scrollWidth > dialog.clientWidth + 1 }
  })
  if (!box) return
  if (!box.isInside || box.isWide) problems.push(`${name}: the dialog does not fit`)
  await browser.picture(join(PICTURES, `dialog-${name.replace(/\W+/g, '-')}.png`))
  await run(() => document.querySelector('dialog[open]').close())
  await rest(300)
}

async function pressAll(place, label, limit = 60) {
  const known = []
  while (known.length < limit) {
    const name = await nextButton(place, known)
    if (name === null) break
    known.push(name)
    await rest(260)
    await lookAtDialog(name)
  }
  pressed.push(`${label}: ${known.length}`)
}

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
for (const [position, panel] of panels.entries()) {
  await browser.open(page('playing'), 1500)
  await run(() => [...document.querySelectorAll('[class*=dock] button')].at(-2).click())
  await rest(500)
  await run((where, at) => document.querySelectorAll(where)[at].click(), panelButtons, position)
  await rest(1200)
  await browser.picture(join(PICTURES, `panel-${position}.png`))
  await pressAll('aside [class*=content]', panel)
}

await browser.open(page('playing'), 1500)
await pressAll('[class*=dock]', 'the controls')
/** The panels of extensions are pages of their own: each says something, and answers a press. */
const inPanels = [
  ['sleep-timer', '10 min'],
  ['bookmarks', 'Add'],
  ['on-screen-clock', null],
]
await browser.open(page('playing'), 1500)
await run(() => [...document.querySelectorAll('[class*=dock] button')].at(-3).click())
await rest(900)
await run(() => {
  const switches = [...document.querySelectorAll('aside article [role=switch]')].slice(0, 3)
  for (const each of switches) if (each.ariaChecked !== 'true') each.click()
})
await rest(600)
for (const [position, [extension, button]] of inPanels.entries()) {
  await run((at) => [...document.querySelectorAll('aside nav button')].at(at - 3).click(), position)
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
  const name = await nextButton('main', onFirstPage)
  if (name) onFirstPage.push(name)
  await rest(name ? 500 : 0)
  isDone = name === null
}
pressed.push(`the first page: ${onFirstPage.join(', ')}`)

console.log(pressed.join('\n'))
console.log(`panels: ${names.length} in the dock, ${panels.join(', ')}`)
const found = [...new Set(problems)]
for (const problem of found) console.error(`PROBLEM ${problem}`)
await browser.close()
assert.equal(found.length, 0)
console.log('passed: nothing is missing and nothing breaks')
