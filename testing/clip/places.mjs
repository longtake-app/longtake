import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

import settings from './clip.json' with { type: 'json' }

export const PROJECT = join(import.meta.dirname, '../..')
export const WORK = join(PROJECT, 'testing/work/clip')
export const FILMS = join(WORK, 'films')
/** mpv reads its settings here and not in the folder of whoever works on this PC. */
export const ENGINE = join(WORK, 'mpv')
export { settings }

export const convert = (options) =>
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...options], {
    stdio: ['ignore', 'ignore', 'inherit'],
  })
