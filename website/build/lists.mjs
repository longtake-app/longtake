/** The lists on the pages, made from the data of the program itself. */
import { allLanguages, readData, site } from './files.mjs'
import { escape } from './template.mjs'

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
