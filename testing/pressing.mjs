/** Presses everything inside a part of the page, one after the other, as `demonstration.mjs` asks. */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

export const PICTURES = join(import.meta.dirname, 'work/demonstration')
/** These lead away from the page: the program itself would close or start again. */
const LEADS_AWAY = ['Close', 'Minimize', 'Restart to update', 'Project page', 'awesome-mpv']
/** A list without an end would be pressed for ever. */
const MOST = 80
mkdirSync(PICTURES, { recursive: true })

/** Everything that can be pressed and seen inside `place` and has not been pressed there yet. */
export const nextButton = (browser, place, known) =>
  browser.run(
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
async function lookAtDialog(browser, name) {
  const { run, rest, problems } = browser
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

/** Says how many there were; nothing at all means that this looked at the wrong place. */
export async function pressAll(browser, place, label, avoided = []) {
  const known = [...avoided]
  while (known.length < MOST) {
    const name = await nextButton(browser, place, known)
    if (name === null) break
    known.push(name)
    await browser.rest(260)
    await lookAtDialog(browser, name)
  }
  const count = known.length - avoided.length
  if (count === 0) browser.problems.push(`${label}: there is nothing to press`)
  return `${label}: ${count}`
}
