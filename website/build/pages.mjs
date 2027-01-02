import { allLanguages, read, readData, site, write } from './files.mjs'
import { extensionCards } from './extensionCards.mjs'
import { clipOf } from './clips.mjs'
import { filmCredits, languageBooks, translatorNames } from './lists.mjs'
import { phoneParts } from './phone.mjs'
import { proofreadingValues } from './proofreading.mjs'
import { signOf } from './signs.mjs'
import { downloadMenu, sourceCards } from './sources.mjs'
import { escape, fill, link } from './template.mjs'

export const frame = read('website/parts/frame.html')
export const homeOf = (language) => (language === 'en' ? '/' : `/${language}/`)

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
  return `<a href="${address}" data-counted="donate" style="--colour: ${colour}">
    ${sign}<strong>${name}</strong><span>${place}</span>
  </a>`
}

/** A place in the repository, of the release that the website hands out. */
const inRepository = (place) => site.repository + place.replaceAll('{release}', site.release)

function outwardLinks(language, words) {
  const donations = site.donate.map(donation)
  return {
    downloadButton: link(
      inRepository(site.download),
      words['hero.download'],
      'button',
      'installer',
    ),
    releaseLink: link(inRepository(site.releaseNotes), words['hero.release'], ''),
    releaseButton: link(inRepository(site.releaseNotes), words['hero.release'], 'button quiet'),
    downloadMenu: downloadMenu(words, {
      installer: inRepository(site.download),
      help: `${homeOf(language)}install/`,
    }),
    sourceCards: sourceCards(language, words),
    starLink: `<a class="button star" data-counted="star" href="${site.repository}">
      ${signOf('star')}${escape(words['star.button'])}</a>`,
    codeLink: link(site.repository, words['open.code'], ''),
    translateLink: link(inRepository(site.translate), words['nav.translate'], 'button quiet'),
    macLink: link(inRepository(site.mac), words['hero.mac'], ''),
    storeLink: link(site.store.address, words['list.handIn']),
    reportAddress: escape(`${site.repository}/issues/new?template=problem.yml`),
    maintainerLink: link(site.maintainer.address, site.maintainer.name, ''),
    donateLinks: donations.join('') || `<p>${escape(words['support.soon'])}</p>`,
  }
}

export function valuesOf(language, path, words) {
  const places = site.languages.map((code) => ({ code, place: `${homeOf(code)}${path}` }))
  const texts = Object.entries(words).map(([name, text]) => [name, escape(text)])
  return {
    ...Object.fromEntries(texts),
    ...outwardLinks(language, words),
    ...proofreadingValues(homeOf(language), words),
    ...phoneParts(language, words),
    mark,
    heroRows: rowsOf(words['hero.line']),
    language,
    direction: allLanguages[language].isRightToLeft ? 'rtl' : 'ltr',
    languageName: allLanguages[language].name,
    home: homeOf(language),
    path: `${homeOf(language)}${path}`,
    page: path.split('/')[0] || 'index',
    address: site.address,
    contact: site.contact,
    size: site.downloadSize,
    release: site.release,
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
    languageBooks: languageBooks(homeOf(language), words),
    translatorNames: translatorNames(words),
    filmCredits: filmCredits(),
    heroClip: clipOf('hero', language, words),
    seriesClip: clipOf('series', language, words),
    installClip: clipOf('install', language, words),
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
  const values = { ...valuesOf(language, '', words), alternates: '', page: 'missing' }
  values.pageTitle = `${values['missing.title']} · Longtake`
  const place = `${homeOf(language)}404.html`.slice(1)
  const main = fill(read('website/pages/404.html'), values)
  write(place, fill(frame, { ...values, main }))
}
