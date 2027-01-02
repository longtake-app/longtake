/** Starts Wrangler, which is no part of the project, without a shell that would read the words. */
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'

const PROJECT = join(import.meta.dirname, '..')
const NPX = join(dirname(process.execPath), 'node_modules/npm/bin/npx-cli.js')
const SETTINGS = ['--config', 'website/wrangler.jsonc']

export function runWrangler(wish, input) {
  const stdio = [input === undefined ? 'ignore' : 'pipe', 'pipe', 'inherit']
  const options = { cwd: PROJECT, encoding: 'utf8', stdio, input }
  return execFileSync(process.execPath, [NPX, 'wrangler', ...wish], options)
}

/** `place` is `--remote`, or `--local` for the database of `wrangler dev`. */
export function askDatabase(place, ...wish) {
  const command = ['d1', 'execute', 'longtake-translations', place, '--json', '--yes']
  return JSON.parse(runWrangler([...command, ...wish, ...SETTINGS]))[0].results
}

export const setSecret = (name, secret) =>
  runWrangler(['secret', 'put', name, ...SETTINGS], `${secret}\n`)
