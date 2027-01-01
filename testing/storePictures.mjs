/**
 * Takes the pictures for the Microsoft Store from the demonstration, in each language of the listing:
 * `node testing/storePictures.mjs http://127.0.0.1:18220`, with the built website there.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const PROJECT = join(import.meta.dirname, '..')
const LISTINGS = join(PROJECT, 'docs/store/i18n')
const PICTURES = join(PROJECT, 'docs/store/screenshots')
/** The Store wants 1920 by 1080; drawn larger, so that the words can be read in its small pictures. */
const SHARPNESS = 1.5
const size = { width: 1280, height: 720, deviceScaleFactor: SHARPNESS, mobile: false }
const FIRST_PORT = 18250
const languages = readdirSync(LISTINGS)
  .map((name) => /^listing\.([\w-]+)\.json$/.exec(name)?.[1])
  .filter(Boolean)

async function takeAll(language, place) {
  const words = JSON.parse(readFileSync(join(PROJECT, `languages/${language}.json`), 'utf8'))
  const folder = join(PICTURES, language)
  mkdirSync(folder, { recursive: true })
  const browser = await openBrowser(FIRST_PORT + place)
  const { ask, run, rest } = browser
  await ask('Emulation.setDeviceMetricsOverride', size)
  const press = async (name) => {
    await run((wanted) => {
      const all = [...document.querySelectorAll('button')]
      const found = all.find((each) => (each.ariaLabel || each.textContent).trim() === wanted)
      if (!found) throw new Error(`there is no button "${wanted}"`)
      found.click()
    }, words[name] ?? name)
    await rest(1100)
  }
  const open = (wishes) => browser.open(`${base}/try/?store&language=${language}&${wishes}`, 3000)
  const take = async (name) => {
    const { data } = await ask('Page.captureScreenshot')
    writeFileSync(join(folder, `${name}.png`), Buffer.from(data, 'base64'))
  }

  await open('playing=52&steady')
  await take('01-player')
  await open('')
  await take('02-home')
  await open('playing=52&steady')
  await press('control.tracks')
  await take('03-subtitles')
  await press('style.title')
  await take('04-style')
  await open('playing=345&steady')
  await press('control.extensions')
  await press('extensions.discover')
  await rest(900)
  await take('05-extensions')
  await press('control.settings')
  await press('settings.view.look')
  await press('Nordic')
  await take('06-themes')
  await browser.close()
}

await Promise.all(languages.map(takeAll))
console.log(`six pictures for each of ${languages.join(', ')}`)
