/**
 * Draws what is shown where the website is shared, and above the notes of a release:
 * `npm run website:cards`, after `npm run website` and whenever the first line or the picture of
 * the player changes. Needs Chrome.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'

import { OUTPUT, PROJECT, read, site } from './files.mjs'
import { mark, wordsOf } from './pages.mjs'
import { escape, fill } from './template.mjs'

const CHROME = join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe')
const cards = [
  ...site.languages.map((language) => ({
    language,
    page: 'card',
    size: '1200,630',
    picture: `website/share/${language}.png`,
  })),
  { language: 'en', page: 'release', size: '1600,440', picture: 'docs/release/banner.png' },
  // Put in by hand on GitHub, under the settings of the project: nothing else can do that.
  { language: 'en', page: 'preview', size: '1280,640', picture: 'docs/pictures/preview.png' },
  // The Microsoft Store wants this one without any words.
  { language: 'en', page: 'hero', size: '3840,2160', picture: 'docs/store/art/super-hero.png' },
]
const kinds = { '.png': 'image/png', '.woff2': 'font/woff2' }

if (process.argv[2] === 'serve') serve()
else draw()

/** In a program of its own, because the drawing below waits for Chrome without a pause. */
function serve() {
  const server = createServer(({ url }, response) => {
    const [, page, language] = /^\/draw\/(\w+)\/([\w-]+)$/.exec(url) ?? []
    if (page) {
      const texts = Object.entries(wordsOf(language)).map(([name, text]) => [name, escape(text)])
      const values = { ...Object.fromEntries(texts), mark, language }
      response.setHeader('Content-Type', 'text/html; charset=utf-8')
      return response.end(fill(read(`website/share/${page}.html`), values))
    }
    const file = join(OUTPUT, url)
    if (!file.startsWith(OUTPUT) || !existsSync(file)) return response.writeHead(404).end()
    response.setHeader('Content-Type', kinds[extname(file)] ?? 'application/octet-stream')
    response.end(readFileSync(file))
  })
  server.listen(0, '127.0.0.1', () => {
    const profile = mkdtempSync(join(tmpdir(), 'longtake-cards-'))
    process.send({ port: server.address().port, profile })
  })
}

async function draw() {
  const { fork } = await import('node:child_process')
  const server = fork(import.meta.filename, ['serve'])
  const { port, profile } = await new Promise((resolve) => server.once('message', resolve))
  for (const { language, page, size, picture } of cards) {
    const options = [
      '--headless=new',
      '--hide-scrollbars',
      '--default-background-color=00000000',
      '--virtual-time-budget=4000',
    ]
    const places = [`--user-data-dir=${profile}`, `--screenshot=${join(PROJECT, picture)}`]
    const address = `http://127.0.0.1:${port}/draw/${page}/${language}`
    spawnSync(CHROME, [...options, ...places, `--window-size=${size}`, address])
    console.log(picture)
  }
  server.kill()
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
