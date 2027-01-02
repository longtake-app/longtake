import type { Line, LineNews } from '../src/handset/line'
import type { Order, Scene, SceneFilm } from '../src/phone/phoneTypes'
import { sampleFilms } from './sampleFilms'
import { coverAddress, stillAddress } from './sampleFootage'

const wishes = new URLSearchParams(location.search)

const film: SceneFilm = {
  title: 'Spring (2019)',
  position: 86,
  duration: 464,
  speed: 1,
  isPaused: false,
  isWaiting: false,
  skippable: wishes.has('skip') ? 'introduction' : null,
  hasPrevious: true,
  hasNext: true,
  sounds: [{ track: 1, name: 'English', details: 'FLAC · 5.1', isChosen: true }],
  subtitles: [
    { track: 1, name: 'ไทย', details: 'Signs and dialogue · ASS', isChosen: true },
    { track: 2, name: 'English', details: 'Full · ASS', isChosen: false },
    { track: 3, name: '日本語', details: 'SRT', isChosen: false },
  ],
  subtitleDelay: 0,
  subtitleSize: 38,
  queue: sampleFilms.map(({ title }, place) => ({ place, title, isCurrent: place === 1 })),
}

/**
 * Stands in for the PC when `phone.html?pretend` is opened in a browser: `&home` without a film,
 * `&lost` and `&over` without a connection, `&language=th`, `&theme=daylight`, `&skip`.
 */
export function pretendLine(_pass: unknown, news: LineNews): Line {
  let scene: Scene = {
    language: wishes.get('language') ?? 'en',
    theme: wishes.get('theme') ?? 'longtake',
    accent: 'theme',
    skipSeconds: 10,
    volume: 64,
    isMuted: false,
    isFullscreen: true,
    film: wishes.has('home') ? null : film,
    history: sampleFilms.map(({ identifier, title, duration }, place) => ({
      identifier,
      title,
      duration,
      position: duration * (0.2 + place * 0.2),
      isWatched: place === 2,
    })),
  }
  const change = (changes: Partial<Scene>) => news.scene((scene = { ...scene, ...changes }))
  setTimeout(() => {
    if (wishes.has('over')) return news.isOver()
    news.isOpen(true)
    change({})
    if (wishes.has('lost')) news.isOpen(false)
  }, 300)

  function order(wanted: Order) {
    const now = scene.film
    if (wanted.kind === 'leaveFilm') change({ film: null })
    if (wanted.kind === 'playAgain') change({ film })
    if (wanted.kind === 'chooseSubtitles' && now) {
      const isChosen = (track: number) => track === wanted.track
      const subtitles = now.subtitles.map((each) => ({ ...each, isChosen: isChosen(each.track) }))
      change({ film: { ...now, subtitles } })
    }
  }
  return {
    order,
    picture: async (place) =>
      place.kind === 'moment'
        ? stillAddress(sampleFilms[0]!.identifier, place.seconds)
        : coverAddress(place.identifier),
  }
}
