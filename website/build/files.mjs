/** Where the website reads from and writes to. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const PROJECT = join(import.meta.dirname, '../..')
export const OUTPUT = join(PROJECT, 'website/output')

export const read = (file) => readFileSync(join(PROJECT, file), 'utf8')
export const readData = (file) => JSON.parse(read(file))

export function write(file, content) {
  const place = join(OUTPUT, file)
  mkdirSync(dirname(place), { recursive: true })
  writeFileSync(place, content)
}

export const site = readData('website/site.json')
export const allLanguages = readData('config/languages.json')
