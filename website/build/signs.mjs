/** The signs of extensions and of the pages, as the program draws them. */
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { PROJECT, readData, site } from './files.mjs'
import { readCatalogue } from './store.mjs'

const FOLDER = join(PROJECT, 'node_modules/lucide-react/dist/esm/icons')
const OF_THE_PAGES = ['download', 'star', ...site.sources.map(({ icon }) => icon)]
const signs = new Map()

export const shippedManifests = () =>
  readdirSync(join(PROJECT, 'extensions')).map((folder) =>
    readData(`extensions/${folder}/extension.json`),
  )

/** They are modules, so they are read once before the pages are written. */
export async function readSigns() {
  const listed = readCatalogue().entries.map(({ manifest }) => manifest)
  const ofExtensions = [...shippedManifests(), ...listed].map(({ icon }) => icon)
  for (const icon of [...OF_THE_PAGES, ...ofExtensions]) {
    const sign = await import(pathToFileURL(join(FOLDER, `${icon}.mjs`)))
    signs.set(icon, renderToStaticMarkup(createElement(sign.default)))
  }
}

export const signOf = (icon) => signs.get(icon)
