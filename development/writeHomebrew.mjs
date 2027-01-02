/**
 * Writes the recipe with which Homebrew builds a version on a person's Mac:
 * `node development/writeHomebrew.mjs <source archive> <its address> <folder>`. What comes out goes
 * into `Formula` of longtake-app/homebrew-tap.
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PROJECT = join(import.meta.dirname, '..')
const RECIPE = 'longtake.rb'

const [, , archive, address, folder] = process.argv
if (!folder) throw new Error('which archive, where is it to be fetched, and where to?')
const { version } = JSON.parse(readFileSync(join(PROJECT, 'package.json'), 'utf8'))
const checksum = createHash('sha256').update(readFileSync(archive)).digest('hex')
const values = { version, address, checksum }

const pattern = readFileSync(join(PROJECT, 'development/homebrew', RECIPE), 'utf8')
const recipe = pattern.replace(/"\{(\w+)\}"/g, (whole, name) => {
  if (!values[name]) throw new Error(`nothing is known of ${name}`)
  return JSON.stringify(values[name])
})
mkdirSync(folder, { recursive: true })
writeFileSync(join(folder, RECIPE), recipe)
