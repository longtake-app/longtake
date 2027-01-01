/**
 * Films the clip of the first page anew, in every language of the website, with the real program
 * and the real mpv, behind all other windows and without a sound: `node testing/clip/record.mjs`.
 * Needs ffmpeg 8 or later, the built program and the films of `npm run website:film`.
 */
import { execFileSync } from 'node:child_process'

import { joinScenes } from './join.mjs'
import { ENGINE, PROJECT, settings } from './places.mjs'
import { prepareFilms, prepareHistory } from './prepare.mjs'

const { width, height, sharpness } = settings.window
const languages = Object.keys(settings.languages)

prepareFilms()
for (const language of languages) {
  const folder = `data-clip-${language}`
  prepareHistory(folder, language)
  const options = ['-steps', 'clip/scenes.mjs', '-folder', folder, '-width', width]
  const size = [...options, '-height', height, '-sharpness', sharpness].map(String)
  const script = ['-NoProfile', '-File', 'testing/runQuietly.ps1', ...size]
  const env = { ...process.env, MPV_HOME: ENGINE }
  execFileSync('powershell', script, { cwd: PROJECT, stdio: 'inherit', env })
}
await joinScenes(languages)
