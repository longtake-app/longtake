/** What the files of the website cannot do by themselves: films in parts, and the translations. */
import { giveFilm } from './film.mjs'
import { answerTranslations } from './translations.mjs'

export default {
  fetch(request, environment) {
    const { pathname } = new URL(request.url)
    return pathname.startsWith('/api/')
      ? answerTranslations(request, environment)
      : giveFilm(request, environment)
  },
}
