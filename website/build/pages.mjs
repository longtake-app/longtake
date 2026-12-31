import { marked } from 'marked'

import { allLanguages, read, readData, site, write } from './files.mjs'
import { extensionCards } from './extensionCards.mjs'
import { filmCredits, languageBooks } from './lists.mjs'
import { escape, fill, link } from './template.mjs'

const frame = read('website/parts/frame.html')
const homeOf = (language) => (language === 'en' ? '/' : `/${language}/`)

export const mark = read('design/proposals/Longtake.svg')
  .replace('<svg ', '<svg aria-hidden="true" ')
  .replaceAll('#1b3bd6', 'currentColor')
  .replace('viewBox="0 0 512 512"', 'viewBox="24 56 440 440"')

/** The words of the program and of the website, English where a language has none yet. */
export function wordsOf(language) {
  return {
    ...readData('languages/en.json'),
    ...readData(`languages/${language}.json`),
    ...readData('website/words/en.json'),
    ...readData(`website/words/${language}.json`),
  }
}

/** Each row of the first line rises by itself. */
const rowsOf = (text) =>
  text
    .split('\n')
    .map((row, place) => `<span style="--row: ${place}"><span>${escape(row)}</span></span>`)
    .join(' ')

/** The signs of the places are from Simple Icons, which gives them away (CC0). */
function donation({ name, address, icon, colour }) {
  const sign = read(`website/icons/${icon}.svg`)
    .replace(/<title>.*?<\/title>/, '')
    .replace('role="img"', 'aria-hidden="true"')
  const place = address.replace('https://', '')
  return `<a href="${address}" style="--colour: ${colour}">
    ${sign}<strong>${name}</strong><span>${place}</span>
  </a>`
}

/** Links that are empty until the owner has said where they lead. */
function outwardLinks(words) {
  const soon = escape(words['hero.soon'])
  const code = escape(words['open.code'])
  const donations = site.donate.map(donation)
  return {
    downloadButton:
      link(site.download, words['hero.download']) ||
      `<span class="button" aria-disabled="true">${soon}</span>`,
    codeLink: site.repository ? link(site.repository, words['open.code'], '') : `${code} (${soon})`,
    translateLink: link(site.translate, words['nav.translate'], 'button quiet'),
    storeLink:
      link(site.store.address, words['list.handIn']) ||
      `<span class="button" aria-disabled="true">${soon}</span>`,
    donateLinks: donations.join('') || `<p>${escape(words['support.soon'])}</p>`,
  }
}

function valuesOf(language, path, words) {
  const places = site.languages.map((code) => ({ code, place: `${homeOf(code)}${path}` }))
  const texts = Object.entries(words).map(([name, text]) => [name, escape(text)])
  return {
    ...Object.fromEntries(texts),
    ...outwardLinks(words),
    mark,
    heroRows: rowsOf(words['hero.line']),
    language,
    direction: allLanguages[language].isRightToLeft ? 'rtl' : 'ltr',
    languageName: allLanguages[language].name,
    home: homeOf(language),
    path: `${homeOf(language)}${path}`,
    address: site.address,
    contact: site.contact,
    size: site.downloadSize,
    alternates: places
      .map(({ code, place }) => {
        return `<link rel="alternate" hreflang="${code}" href="${site.address}${place}" />`
      })
      .join('\n    '),
    languageLinks: places
      .map(({ code, place }) => {
        const current = code === language ? ' aria-current="true"' : ''
        const { name } = allLanguages[code]
        return `<li><a lang="${code}" href="${place}"${current}>${name}</a></li>`
      })
      .join(''),
    extensionCards: extensionCards(language, words),
    languageBooks: languageBooks(words),
    filmCredits: filmCredits(),
  }
}

export function buildPage(language, page) {
  const words = wordsOf(language)
  const isHome = page === 'index'
  const path = isHome ? '' : `${page}/`
  const title = isHome ? words.title : `${words[`${site.titles[page] ?? page}.title`]} · Longtake`
  const values = { ...valuesOf(language, path, words), pageTitle: escape(title) }
  const main = fill(read(`website/pages/${page}.html`), values)
  write(`${values.path.slice(1)}index.html`, fill(frame, { ...values, main }))
  return values.path
}

/** One for each language: the nearest one above the address that is not there is given. */
export function buildMissingPage(language) {
  const words = wordsOf(language)
  const values = { ...valuesOf(language, '', words), alternates: '' }
  values.pageTitle = `${values['missing.title']} · Longtake`
  const place = `${homeOf(language)}404.html`.slice(1)
  const main = fill(read('website/pages/404.html'), values)
  write(place, fill(frame, { ...values, main }))
}

/** `docs/EXTENSIONS.md` is `/documentation/extensions/` here, and other files are only named. */
function withOurAddresses(text) {
  const addresses = Object.entries(site.documents).map(([name, file]) => [
    file.replace('docs/', ''),
    `/documentation/${name}/`,
  ])
  const known = Object.fromEntries(addresses)
  return text.replace(/<a href="(?!https?:|#)([^"]+)">(.*?)<\/a>/g, (_whole, file, name) => {
    const address = known[file.replace(/^(\.\/|docs\/)/, '')]
    return address ? `<a href="${address}">${name}</a>` : name
  })
}

/** The documents of the project as pages, so that there is one text and not two. */
export function buildDocument([name, file]) {
  const words = wordsOf('en')
  const path = `documentation/${name}/`
  const text = withOurAddresses(marked.parse(read(file)))
  const [, title] = /<h1>(.*?)<\/h1>/.exec(text)
  const values = { ...valuesOf('en', path, words), alternates: '' }
  // A document exists in one language: the others lead to their list of documents.
  values.languageLinks = values.languageLinks.replace(
    new RegExp(`href="(/[\\w-]+/documentation/)${name}/"`, 'g'),
    'href="$1"',
  )
  values.pageTitle = `${title} · Longtake`
  const main = `<main class="page text">${text}</main>`
  write(`${path}index.html`, fill(frame, { ...values, main }))
  return `/${path}`
}
