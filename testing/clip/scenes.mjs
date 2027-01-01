/** Plays the scenes in the real program and films each: started by `testing/clip/record.mjs`. */
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { capture, connect } from '../realProgram.mjs'
import { film } from './camera.mjs'
import { FILMS, PROJECT, settings, WORK } from './places.mjs'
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
const { drawn } = settings
const nameOf = (code) => new Intl.DisplayNames(language, { type: 'language' }).of(code)

const seek = async (scene) => {
  await engine('seek', settings.begins[scene], 'absolute+exact')
  await rest(300)
}
async function until(isTrue, tries = 40) {
  for (let count = 0; count < tries; count += 1) {
    if (await run(isTrue)) return
    await rest(150)
  }
  throw new Error(`never happened: ${isTrue}`)
}

/** At once and without the pointer, between the scenes. */
const switchTo = async (name) => {
  await run((wanted) => {
    const called = (each) => (each.ariaLabel || each.textContent).trim()
    ;[...document.querySelectorAll('button')].find((each) => called(each) === wanted).click()
  }, name)
  await rest(900)
}

/** What is pressed next comes into sight first, as it does for somebody who looks for it. */
const reveal = async (name, within = 'aside') => {
  await run(
    (wanted, scope) => {
      const buttons = [...document.querySelectorAll(`${scope} button`)]
      const called = (each) => (each.ariaLabel || each.textContent).trim()
      const exact = buttons.find((each) => called(each) === wanted)
      const found = exact ?? buttons.find((each) => called(each).startsWith(wanted))
      found.scrollIntoView({ behavior: 'smooth', block: 'center' })
    },
    name,
    within,
  )
  await rest(600)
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
    await run(() => {
      const fold = document.querySelector('aside section button[aria-expanded]')
      fold.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
    await rest(600)
    await pointer.press(words['tracks.second'], { within: 'aside' })
    await rest(450)
    const second = 'aside section:has([aria-expanded=true])'
    await reveal(nameOf('ja'), second)
    await pointer.press(nameOf('ja'), { within: second })
    await rest(900)
    await pointer.press(words['control.tracks'])
    await rest(200)
    await pointer.glide(800, 210, 700)
    await rest(1700)
  },
  async install() {
    await rest(350)
    await pointer.press(words['extensions.askAdd'], { within: '[data-wanted]' })
    await until(() => Boolean(document.querySelector('dialog[open]')))
    await rest(650)
    await pointer.press(words['extensions.askAdd'], { within: 'dialog[open]' })
    await rest(800)
    await pointer.press(words['control.extensions'])
    await rest(200)
    await pointer.glide(900, 200, 500)
    await rest(500)
  },
  async themes() {
    await rest(400)
    for (const theme of settings.themes) {
      await pointer.press(theme, { within: 'aside', milliseconds: 380 })
      await rest(450)
    }
    const frosted = words['settings.panelBackground.frosted']
    await reveal(frosted)
    await pointer.press(frosted, { within: 'aside' })
    await rest(2000)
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
  async install() {
    await invoke('play_files', { files: [join(FILMS, `${drawn.title}.mkv`)] })
    await rest(2500)
    await engine('set_property', 'sub-visibility', false)
    await engine('set_property', 'mute', false)
    await engine('set_property', 'pause', true)
    await seek('install')
    await switchTo(words['control.extensions'])
    await switchTo(words['extensions.discover'])
    await switchTo(words['extensions.effect'])
    await run((name) => {
      const cards = [...document.querySelectorAll('aside article')]
      cards.find((each) => each.textContent.includes(name)).dataset.wanted = ''
    }, drawn.extension)
    await pointer.place(420, 300)
  },
  async themes() {
    await engine('set_property', 'video-zoom', 0)
    await engine('set_property', 'video-pan-y', 0)
    await seek('themes')
    await engine('set_property', 'pause', false)
    await switchTo(words['control.settings'])
    await switchTo(words['settings.view.look'])
    await pointer.place(420, 300)
  },
}

/** The same picture twice, as the program shows it without the effect and with it. */
async function takeBoth() {
  const shaders = await engine('get_property', 'glsl-shaders')
  assert.ok(shaders.length > 0, 'the effect works at once')
  await engine('set_property', 'video-zoom', drawn.zoom)
  await engine('set_property', 'video-pan-y', drawn.panDown)
  await run(() => (document.querySelector('#application').style.opacity = 0))
  await run(() => document.querySelector('#pointer').remove())
  for (const [place, label] of drawn.labels[language].entries()) {
    await engine('set_property', 'glsl-shaders', place === 0 ? [] : shaders)
    await run(
      (text, side) => {
        document.querySelector('#label')?.remove()
        const sign = Object.assign(document.createElement('div'), {
          id: 'label',
          textContent: text,
        })
        sign.style = `position: fixed; bottom: 34px; ${side}: 34px; padding: 9px 18px;
          border-radius: 999px; background: rgb(12 11 15 / 0.82); color: #fff;
          font: 600 20px var(--font, sans-serif)`
        document.body.append(sign)
      },
      label,
      place === 0 ? 'left' : 'right',
    )
    await rest(700)
    capture(`clip/${language}-sharp-${place}`)
  }
  await run(() => {
    document.querySelector('#label').remove()
    document.querySelector('#application').style.opacity = 1
  })
}

const times = {}
for (const scene of settings.scenes) {
  if (scene === 'sharp') {
    await takeBoth()
    continue
  }
  await before[scene]()
  await rest(300)
  const file = join(WORK, `${language}-${scene}.mp4`)
  times[scene] = await film(windowHandle, file, scenes[scene])
}
writeFileSync(join(WORK, `${language}-times.json`), JSON.stringify(times))
console.log(`filmed in ${language}: ${settings.scenes.join(', ')}`)
page.close()
