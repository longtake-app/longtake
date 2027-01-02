import type { Line, LineNews } from '../src/handset/line'
import type { Scene } from '../src/phone/phoneTypes'
import { openRemoteChannel } from './remoteChannel'
import { sampleFilms } from './sampleFilms'
import { coverAddress, stillAddress } from './sampleFootage'

const AGAIN_MILLISECONDS = 700

/** The phone beside the player of the website: what is pressed on it happens there. */
export function remoteLine(_pass: unknown, news: LineNews): Line {
  let scene: Scene | null = null
  const channel = openRemoteChannel((word) => {
    if (word.kind !== 'scene') return
    clearInterval(knocking)
    if (!scene) news.isOpen(true)
    scene = word.scene
    news.scene(scene)
  })
  // The player may open later than the phone.
  const knocking = setInterval(() => channel?.say({ kind: 'hello' }), AGAIN_MILLISECONDS)
  return {
    order: (order) => channel?.say({ kind: 'order', order }),
    async picture(place) {
      if (place.kind === 'history') return coverAddress(place.identifier)
      const film = sampleFilms.find(({ title }) => title === scene?.film?.title)
      return film ? stillAddress(film.identifier, place.seconds) : null
    },
  }
}
