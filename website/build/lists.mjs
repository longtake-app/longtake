/** The lists on the pages, made from the data of the program itself. */
import { allLanguages, read, readData, site, write } from './files.mjs'
import { escape } from './template.mjs'

const FLAGS = 'node_modules/country-flag-icons/3x2'

/** The country the program shows for a language as well: where most of its readers live. */
function flagOf(code) {
  const { region } = new Intl.Locale(code).maximize()
  const file = `flags/${region}.svg`
  write(file, read(`${FLAGS}/${region}.svg`))
  return `<img src="/${file}" width="30" height="20" alt="" loading="lazy" />`
}

export function languageBooks(words) {
  const books = Object.entries(allLanguages).map(([code, { name }]) => {
    const state = site.maintained.includes(code) ? 'checked' : 'machine'
    const text = escape(words[`translate.state.${state}`])
    const title = `<span lang="${code}">${escape(name)}</span>`
    return `<li>${flagOf(code)}${title}<small>${text}</small></li>`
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
