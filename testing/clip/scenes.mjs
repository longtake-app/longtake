/** Plays the scenes in the real program and films each: started by `testing/clip/record.mjs`. */
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { connect } from '../realProgram.mjs'
import { film } from './camera.mjs'
import { PROJECT, settings, WORK } from './places.mjs'
import { pointerOf } from './pointer.mjs'

const [, , windowHandle] = process.argv
const page = await connect()
const { run, rest } = page
const pointer = pointerOf(page)
const invoke = (command, values) =>
  run((name, given) => window.__TAURI_INTERNALS__.invoke(name, given), command, values)
const engine = (...command) => invoke('engine_command', { command })
await rest(1500)
const language = await run(() => document.documentElement.lang)
const words = JSON.parse(readFileSync(join(PROJECT, `languages/${language}.json`), 'utf8'))
const nameOf = (code) => new Intl.DisplayNames(language, { type: 'language' }).of(code)

const seek = async (scene) => {
  await engine('seek', settings.begins[scene], 'absolute+exact')
  await rest(300)
}
/** At once and without the pointer, between the scenes. */
const switchTo = async (name) => {
  await run((wanted) => {
    const called = (each) => (each.ariaLabel || each.textContent).trim()
    ;[...document.querySelectorAll('button')].find((each) => called(each) === wanted).click()
  }, name)
  await rest(900)
}

const scenes = {
  async resume() {
    await rest(500)
    await pointer.press('', { within: 'article', milliseconds: 800 })
    await rest(700)
    await pointer.glide(520, 330, 700)
    await rest(2900)
  },
  async skip() {
    await rest(700)
    await pointer.glide(640, 400, 450)
    await rest(350)
    await pointer.press(words['control.skipIntroduction'], { milliseconds: 550 })
    await rest(250)
    await pointer.glide(620, 300, 700)
    await rest(2300)
  },
  async subtitles() {
    await rest(500)
    await pointer.press(words['control.tracks'])
    await rest(500)
    await run((title) => {
      const titles = [...document.querySelectorAll('aside h3')]
      const second = titles.find((each) => each.textContent === title)
      second.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, words['tracks.second'])
    await rest(650)
    await pointer.press(nameOf('ja'), { within: 'aside', position: 1 })
    await rest(900)
    await pointer.press(words['control.tracks'])
    await rest(200)
    await pointer.glide(800, 210, 700)
    await rest(1700)
  },
  async style() {
    await rest(500)
    for (const look of ['yellow', 'box', 'cinema']) {
      await pointer.press(words[`style.preset.${look}`], { within: 'aside', milliseconds: 500 })
      await rest(1150)
    }
    await rest(500)
  },
}

const before = {
  /** The film is really left in the middle before somebody goes on with it. */
  async resume() {
    await run(() => document.querySelector('article button').click())
    await rest(2500)
    await seek('left')
    await switchTo(words['window.back'])
    await rest(1500)
    const [{ position, duration }] = await invoke('history_list')
    assert.ok(position >= settings.begins.left && duration > position, 'it was written down')
    await pointer.place(640, 250)
  },
  async skip() {
    await seek('skip')
    await pointer.place(470, 240)
  },
  async subtitles() {
    const tracks = await engine('get_property', 'track-list')
    const { id } = tracks.find(
      ({ type, lang }) => type === 'sub' && lang === settings.languages[language],
    )
    await engine('set_property', 'sid', id)
    await engine('set_property', 'secondary-sid', 'no')
    await seek('subtitles')
    await pointer.place(470, 240)
  },
  async style() {
    await engine('set_property', 'secondary-sid', 'no')
    await switchTo(words['control.tracks'])
    await switchTo(words['style.title'])
    await seek('style')
    await pointer.place(420, 300)
  },
}

const times = {}
for (const scene of settings.scenes) {
  await before[scene]()
  await rest(300)
  const file = join(WORK, `${language}-${scene}.mp4`)
  times[scene] = await film(windowHandle, file, scenes[scene])
}
writeFileSync(join(WORK, `${language}-times.json`), JSON.stringify(times))
console.log(`filmed in ${language}: ${settings.scenes.join(', ')}`)
page.close()
