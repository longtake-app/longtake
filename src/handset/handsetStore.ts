import type { Order, PicturePlace, Scene, SceneFilm } from '../phone/phoneTypes'
import { loadLanguage } from '../language/words'
import { coloursOf } from '../settings/appearance'
import { settingsStore } from '../settings/settingsStore'
import { createStore } from '../state/createStore'
import { limit } from '../text/numbers'
import { openLine, type Line, type LineNews } from './line'
import { takeCode } from './keptPass'

/** As long as this it may be a network that comes back. After it, a new code may be needed. */
const LONG_LOST_MILLISECONDS = 15000
const TOUCH_MILLISECONDS = 8

interface Handset {
  status: 'connecting' | 'open' | 'lost' | 'over'
  isLongLost: boolean
  scene: Scene | null
  /** When the scene came, by the clock of this phone. */
  at: number
}

export const handsetStore = createStore<Handset>({
  status: 'connecting',
  isLongLost: false,
  scene: null,
  at: 0,
})

let line: Line | null = null
let losing: ReturnType<typeof setTimeout> | undefined

function dress({ theme, accent, language }: Scene): void {
  const root = document.documentElement
  const colours = coloursOf(theme, accent)
  for (const [name, colour] of Object.entries(colours)) root.style.setProperty(`--${name}`, colour)
  const meta = document.querySelector('meta[name="theme-color"]')
  meta?.setAttribute('content', colours.backdrop ?? '')
  if (settingsStore.read().language === language) return
  root.lang = language
  void loadLanguage(language).then(() => settingsStore.change({ language }))
}

const news: LineNews = {
  scene(scene) {
    dress(scene)
    handsetStore.change({ scene, at: performance.now() })
  },
  isOpen(isOpen) {
    clearTimeout(losing)
    const { status } = handsetStore.read()
    if (isOpen) return handsetStore.change({ status: 'open', isLongLost: false })
    if (status === 'open') handsetStore.change({ status: 'lost' })
    losing = setTimeout(() => handsetStore.change({ isLongLost: true }), LONG_LOST_MILLISECONDS)
  },
  isOver() {
    clearTimeout(losing)
    handsetStore.change({ status: 'over', scene: null })
  },
}

export function beginHandset(open: typeof openLine = openLine): void {
  line = open(takeCode(), news)
}

export const pictureOf = (place: PicturePlace) => line?.picture(place) ?? Promise.resolve(null)

/** Shown at once as it will be. What the PC says next is right in any case. */
function expect(changes: Partial<Scene>, film: Partial<SceneFilm> = {}): void {
  const { scene } = handsetStore.read()
  if (!scene) return
  const position = positionNow()
  const next = scene.film && { ...scene.film, position, ...film }
  handsetStore.change({ scene: { ...scene, ...changes, film: next }, at: performance.now() })
}

/** A live film has no end. */
const endOf = ({ duration }: SceneFilm) => (duration > 0 ? duration : Infinity)

export function positionNow(): number {
  const { scene, at, status } = handsetStore.read()
  const film = scene?.film
  if (!film) return 0
  const isMoving = !film.isPaused && !film.isWaiting && status === 'open'
  const passed = isMoving ? ((performance.now() - at) / 1000) * film.speed : 0
  return limit(film.position + passed, 0, endOf(film))
}

const expected: Partial<{
  [Kind in Order['kind']]: (order: Extract<Order, { kind: Kind }>) => void
}> = {
  togglePlaying: () =>
    expect({}, { isPaused: !handsetStore.read().scene?.film?.isPaused, position: positionNow() }),
  seekTo: ({ seconds }) => expect({}, { position: seconds }),
  seekBy({ seconds }) {
    const film = handsetStore.read().scene?.film
    if (film) expect({}, { position: limit(positionNow() + seconds, 0, endOf(film)) })
  },
  setVolume: ({ volume }) => expect({ volume, isMuted: false }),
  setMuted: ({ isMuted }) => expect({ isMuted }),
  setFullscreen: ({ isFullscreen }) => expect({ isFullscreen }),
  setSubtitleDelay: ({ seconds }) => expect({}, { subtitleDelay: seconds }),
  setSubtitleSize: ({ size }) => expect({}, { subtitleSize: size }),
}

export function order(wanted: Order): void {
  if (handsetStore.read().status !== 'open') return
  const show = expected[wanted.kind] as ((order: Order) => void) | undefined
  show?.(wanted)
  line?.order(wanted)
}

/** For a button: the finger feels that it was heard, where the phone can do that. */
export function press(wanted: Order): void {
  navigator.vibrate?.(TOUCH_MILLISECONDS)
  order(wanted)
}
