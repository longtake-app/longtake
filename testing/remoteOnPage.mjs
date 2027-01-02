/**
 * The phone on the first page of the website: it joins the player beside it, shows what plays and
 * controls it. `npm run website -- --upcoming` builds it, and then
 * `node testing/remoteOnPage.mjs http://127.0.0.1:18221`.
 */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as rest } from 'node:timers/promises'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const PICTURES = join(import.meta.dirname, 'work/phone-website')
mkdirSync(PICTURES, { recursive: true })
const FIRST_PORT = 18610
const TRIES = 40
const PAUSE = 500
const scenes = [
  { name: 'wide', size: [1440, 900], place: '/th/' },
  { name: 'laptop', size: [1100, 760], place: '/' },
  { name: 'narrow', size: [390, 844], place: '/th/' },
]

/** In both frames, which are pages of this very website. */
const inPage = (part) => `.try iframe[src*="${part}"]`
const facts = (player, phone) => {
  const [screen, handset] = [player, phone].map(
    (place) => document.querySelector(place).contentDocument,
  )
  const film = screen.querySelector('video')
  return {
    isPaused: film?.paused,
    position: film?.currentTime,
    title: handset.querySelector('h1')?.textContent,
    buttons: [...handset.querySelectorAll('button')].map((each) => each.ariaLabel),
  }
}

async function until(wish, look) {
  for (let tries = 0; tries < TRIES; tries += 1) {
    if (await look()) return
    await rest(PAUSE)
  }
  throw new Error(`not so: ${wish}`)
}

async function visit({ name, size: [width, height], place }, port) {
  const browser = await openBrowser(port)
  await browser.size(width, height)
  await browser.open(`${base}${place}`, 1500)
  const see = () => browser.run(facts, inPage('/try/?'), inPage('/try/phone'))
  const press = (label) =>
    browser.run(
      (phone, wanted) => {
        const all = [...document.querySelector(phone).contentDocument.querySelectorAll('button')]
        const button = all.find((each) => new RegExp(wanted).test(each.ariaLabel))
        if (!button) throw new Error(`${wanted}: ${all.map((each) => each.ariaLabel)}`)
        button.click()
      },
      inPage('/try/phone'),
      label,
    )
  for (const part of ['.screen', '.phone']) {
    await browser.run((where) => {
      document.documentElement.style.scrollBehavior = 'auto'
      document.querySelector(where).scrollIntoView({ block: 'center' })
    }, `.try ${part}`)
    await browser.rest(1200)
  }
  await until(`${name}: the phone shows the film`, async () => (await see()).buttons.length)
  await browser.rest(1500)
  await browser.picture(join(PICTURES, `${name}.png`))
  assert.equal((await see()).isPaused, false, `${name}: the film plays`)
  await press('^(Pause|หยุด)')
  await browser.rest(700)
  const paused = await see()
  assert.equal(paused.isPaused, true, `${name}: the phone pauses it`)
  await press('10')
  await browser.rest(900)
  const moved = await see()
  const distance = Math.abs(moved.position - paused.position)
  assert.ok(distance > 5 && distance < 15, `${name}: it moved by ${distance}`)
  assert.deepEqual(browser.problems, [])
  await browser.close()
  return name
}

const done = await Promise.all(scenes.map((scene, place) => visit(scene, FIRST_PORT + place)))
console.log(`the phone controls the player: ${done.join(', ')}`)
