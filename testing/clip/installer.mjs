/**
 * Films the window of the installer from `dist`, with nothing being installed. Started alone by
 * `node testing/clip/installer.mjs`, after `npx vite build`.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as rest } from 'node:timers/promises'

import { openBrowser } from '../ownBrowser.mjs'
import { publish, writeMoments } from './join.mjs'
import { convert, PROJECT, settings, WORK } from './places.mjs'
import { pointerOf } from './pointer.mjs'

const PORT = 18212
const SHARPNESS = 2
const { window: size } = JSON.parse(readFileSync(join(PROJECT, 'config/setup.json'), 'utf8'))
const CLIP = 'install'
const scenes = ['options', 'work', 'default', 'ready']

/** Every picture that Chrome draws, each shown for as long as it stood there. */
async function startCamera(browser, folder) {
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(folder, { recursive: true })
  const pictures = []
  browser.hear('Page.screencastFrame', ({ data, metadata, sessionId: number }) => {
    const file = join(folder, `${pictures.length}.jpg`)
    writeFileSync(file, Buffer.from(data, 'base64'))
    pictures.push({ file, at: metadata.timestamp })
    void browser.ask('Page.screencastFrameAck', { sessionId: number })
  })
  await browser.ask('Page.startScreencast', { format: 'jpeg', quality: 96, everyNthFrame: 1 })
  while (pictures.length === 0) await rest(20)
  return {
    now: () => pictures.at(-1).at - pictures[0].at,
    async end(target) {
      await browser.ask('Page.stopScreencast')
      const lines = pictures.map(({ file, at }, place) => {
        const shown = (pictures[place + 1]?.at ?? at + 0.05) - at
        return `file '${file.replaceAll('\\', '/')}'\nduration ${shown.toFixed(4)}`
      })
      const list = join(folder, 'list.txt')
      writeFileSync(list, lines.join('\n'))
      // A picture from Chrome uses every shade, and a film not the outermost.
      const shades = 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709'
      const even = `fps=60,crop=trunc(iw/2)*2:trunc(ih/2)*2,${shades},format=yuv420p`
      const source = ['-f', 'concat', '-safe', '0', '-i', list, '-vf', even]
      convert([...source, '-c:v', 'h264_nvenc', '-cq', '10', target])
    },
  }
}

async function filmInstaller(language) {
  const words = JSON.parse(readFileSync(join(PROJECT, `languages/setup/${language}.json`), 'utf8'))
  const browser = await openBrowser(18470)
  await browser.ask('Emulation.setDeviceMetricsOverride', {
    ...size,
    deviceScaleFactor: SHARPNESS,
    mobile: false,
  })
  await browser.open(`http://127.0.0.1:${PORT}/setup.html?language=${language}`, 1800)
  const pointer = pointerOf(browser)
  const untilTitle = async (name) => {
    for (let tries = 0; tries < 200; tries += 1) {
      const title = await browser.run(() => [...document.querySelectorAll('h1')].at(-1)?.innerText)
      if (title === words[name]) return
      await rest(60)
    }
    throw new Error(`"${words[name]}" did not come`)
  }
  await pointer.place(600, 120)
  const camera = await startCamera(browser, join(WORK, `installer-${language}`))
  const starts = [0]
  await rest(1300)
  await pointer.press(words['option.default'], { milliseconds: 900 })
  await rest(900)
  await pointer.press(words['fresh.main'], { milliseconds: 800 })
  starts.push(camera.now())
  await untilTitle('end.asDefault.title')
  await rest(1000)
  starts.push(camera.now())
  await pointer.press(words['end.asDefault.main'], { milliseconds: 700 })
  await untilTitle('end.chosen.title')
  starts.push(camera.now())
  await rest(2300)
  const whole = join(WORK, `${CLIP}-${language}-whole.mkv`)
  const duration = camera.now()
  await camera.end(whole)
  await browser.close()
  publish(CLIP, language, whole)
  const round = (seconds) => Number(seconds.toFixed(2))
  return { starts: starts.map(round), duration: round(duration) }
}

async function untilServed(tries = 80) {
  for (let count = 0; count < tries; count += 1) {
    const answer = await fetch(`http://127.0.0.1:${PORT}/setup.html`).catch(() => null)
    if (answer?.ok) return
    await rest(150)
  }
  throw new Error('not served: run npx vite build, and end every other preview')
}

const server = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT)],
  { cwd: PROJECT, stdio: 'ignore' },
)
try {
  await untilServed()
  const moments = { scenes, width: size.width * SHARPNESS, height: size.height * SHARPNESS }
  for (const language of Object.keys(settings.languages)) {
    moments[language] = await filmInstaller(language)
    console.log(`filmed in ${language}: ${JSON.stringify(moments[language])}`)
  }
  await writeMoments({ [CLIP]: moments })
} finally {
  server.kill()
}
