/** What files cannot do by themselves: films in parts, numbers and translations. */
import { tellNumbers } from './dashboard.mjs'
import { giveFilm } from './film.mjs'
import { countPress } from './presses.mjs'
import { answerTranslations } from './translations.mjs'

export default {
  fetch(request, environment) {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/presses') return countPress(request, environment)
    if (pathname === '/api/dashboard') return tellNumbers(request, environment)
    if (pathname.startsWith('/api/')) return answerTranslations(request, environment)
    return giveFilm(request, environment)
  },
}
