/** The lists on the pages, made from the data of the program itself. */
import { allLanguages, read, readData, site, write } from './files.mjs'
import { escape } from './template.mjs'

const translators = readData('website/translators.json')
const FLAGS = 'node_modules/country-flag-icons/3x2'

/** The country the program shows for a language as well: where most of its readers live. */
export function flagOf(code) {
  const { region } = new Intl.Locale(code).maximize()
  const file = `flags/${region}.svg`
  write(file, read(`${FLAGS}/${region}.svg`))
  return `<img src="/${file}" width="30" height="20" alt="" loading="lazy" />`
}

/** Each leads to the page where it can be checked; how many have been is asked there. */
export function languageBooks(home, words) {
  const books = Object.entries(allLanguages).map(([code, { name }]) => {
    const state = site.maintained.includes(code) ? 'checked' : 'machine'
    const text = escape(words[`translate.state.${state}`])
    const title = `<span lang="${code}">${escape(name)}</span>`
    if (code === 'en') return `<li>${flagOf(code)}${title}<small>${text}</small></li>`
    const address = `${home}proofread/?language=${code}`
    return `<li><a href="${address}">${flagOf(code)}${title}
      <small data-checked="${code}">${text}</small></a></li>`
  })
  return books.join('\n')
}

/** Whose suggestions are in the program, as they wanted to be called. */
export function translatorNames(words) {
  const rows = Object.entries(translators).map(([code, names]) => {
    const title = `<span lang="${code}">${escape(allLanguages[code].name)}</span>`
    return `<li>${title}: ${escape(names.join(', '))}</li>`
  })
  if (rows.length === 0) return ''
  return `<h2>${escape(words['translate.credits'])}</h2><ul class="plain">${rows.join('')}</ul>`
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
