/**
 * The page of a release on GitHub:
 * `node development/releaseNotes.mjs <version> <file for the page>`.
 * What is new comes from `docs/release/notes/<version>.json`, and the pictures lie beside it.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PROJECT = join(import.meta.dirname, '..')
const { repository, address } = JSON.parse(readFileSync(join(PROJECT, 'website/site.json'), 'utf8'))
const RAW = repository.replace('github.com', 'raw.githubusercontent.com')
const PICTURES = `${RAW}/main/docs/release`
/** In one line: GitHub breaks these where the text does. */
const UNSIGNED =
  "The installer isn't signed yet, so Windows may show a warning. " +
  "It can't be installed while Smart App Control is on."
const HEADINGS = { new: 'New', changed: 'Changed', fixed: 'Fixed' }

export const sign = (name, size = 20) =>
  `<img src="${PICTURES}/${name}.svg" width="${size}" height="${size}" align="absmiddle" alt="">`
export const heading = (name, text) => `### ${sign(name, 22)}&nbsp; ${text}`

const button = (name, place, text) =>
  `<a href="${place}"><img src="${PICTURES}/button-${name}.svg" height="44" alt="${text}"></a>`

function pageOf(version) {
  const file = join(PROJECT, `docs/release/notes/${version}.json`)
  if (!existsSync(file)) throw new Error(`${file} says what is new, and is not there`)
  const notes = JSON.parse(readFileSync(file, 'utf8'))
  const installer = `${repository}/releases/download/v${version}/Longtake_${version}_x64-setup.exe`
  const banner = `<a href="${address}"><img src="${PICTURES}/banner.png" alt="Longtake"></a>`
  const parts = Object.entries(HEADINGS)
    .filter(([name]) => notes[name]?.length > 0)
    .map(
      ([name, text]) =>
        `${heading(name, text)}\n\n${notes[name].map((each) => `- ${each}`).join('\n')}`,
    )
  return [
    `<p align="center">\n${banner}\n</p>`,
    `<p align="center">\n${[
      button('download', installer, 'Download for Windows'),
      button('install', `${address}/install/`, 'How to install'),
      button('website', address, 'Website'),
    ].join('\n')}\n</p>`,
    ...parts,
    [
      '> [!NOTE]',
      '> Already have Longtake? Open **Settings**, **System** and check for updates.',
      '>',
      `> ${UNSIGNED}`,
    ].join('\n'),
    '',
  ].join('\n\n')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , version, target] = process.argv
  if (!target) throw new Error('which version, and where is the page to go?')
  writeFileSync(target, pageOf(version))
}
