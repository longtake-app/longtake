/** The lists on the pages, made from the data of the program itself. */
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

import { allLanguages, PROJECT, readData, site } from './files.mjs'
import { escape } from './template.mjs'

const choose = (texts, language) => texts[language] ?? texts.en

function extensionCard({ manifest, licence, isShipped }, language, words) {
  const { kind, author, version, website, permissions = [] } = manifest
  const name = escape(choose(manifest.name, language))
  const title = website ? `<a href="${escape(website)}">${name}</a>` : name
  const origin = isShipped ? words['list.builtIn'] : `${author} ${version}`
  const needs = permissions.map((permission) => words[`permission.${permission}`])
  return `<li>
    <strong>${title}</strong><span>${escape(words[`list.kind.${kind}`])}</span>
    <p>${escape(choose(manifest.description, language))}</p>
    <small>${escape([origin, licence, ...needs].filter(Boolean).join(' · '))}</small>
  </li>`
}

export function extensionCards(language, words) {
  const shipped = readdirSync(join(PROJECT, 'extensions')).map((folder) => ({
    manifest: readData(`extensions/${folder}/extension.json`),
    isShipped: true,
  }))
  const all = [...shipped, ...readData('config/catalogue.json').entries]
  return all.map((extension) => extensionCard(extension, language, words)).join('\n')
}

export function languageBooks(words) {
  const books = Object.entries(allLanguages).map(([code, { name }]) => {
    const state = site.maintained.includes(code) ? 'checked' : 'machine'
    const text = escape(words[`translate.state.${state}`])
    return `<li><span lang="${code}">${escape(name)}</span><small>${text}</small></li>`
  })
  return books.join('\n')
}

/** Who made the films that are shown, and under which licence, as those licences ask for. */
export function filmCredits() {
  const credits = readData('website/film/film.json').films.map((film) => {
    const cover = `/try/film/${film.name}/cover.jpg`
    return `<li>
      <img src="${cover}" width="640" height="360" alt="" loading="lazy" />
      <div>
        <strong><a href="${film.page}">${escape(film.title)}</a></strong>
        <span>${escape(film.makers)}</span>
        <a href="${film.licenceAddress}">${film.licence}</a>
      </div>
    </li>`
  })
  return credits.join('\n')
}
