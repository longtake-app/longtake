import { page as phoneConfiguration } from '../../config/phone.json'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { audioTracks, subtitleTracks } from '../engine/tracks'
import { nextFilmOf } from '../player/nextFilm'
import { namedPart } from '../player/skippable'
import { changeStyle } from '../subtitles/subtitleStyleStore'
import { limit } from '../text/numbers'
import { historyStore } from '../welcome/historyStore'
import { leaveFilm } from '../welcome/leaveFilm'
import { wakeControls } from '../window/presence'
import { setFullscreen } from '../window/viewStore'
import type { Order } from './phoneTypes'

const [smallest = 1, largest = 200] = phoneConfiguration.sizeLimits
type Doing<Kind extends Order['kind']> = (order: Extract<Order, { kind: Kind }>) => unknown

/**
 * What each order does. What it names has to be there: a number of a track or of a film is looked
 * up here, and a phone never gives a path.
 */
const doings: { [Kind in Order['kind']]: Doing<Kind> } = {
  togglePlaying: () => playback.togglePlaying(),
  seekTo({ seconds }) {
    const { duration } = engineStore.read()
    // A live one has no end, and no place to go to either.
    if (duration > 0) void playback.seekTo(limit(seconds, 0, duration))
  },
  seekBy: ({ seconds }) => playback.seekBy(seconds),
  setVolume({ volume }) {
    if (engineStore.read().isMuted) void playback.setMuted(false)
    void playback.setVolume(Math.round(limit(volume, 0, 100)))
  },
  setMuted: ({ isMuted }) => playback.setMuted(isMuted),
  previousFilm: () => playback.previousFilm(),
  nextFilm: () => playback.nextFilm(),
  skip() {
    const engine = engineStore.read()
    const part = namedPart(engine, nextFilmOf(engine) !== null)
    if (part) void playback.seekTo(part.end)
  },
  chooseSound({ track }) {
    const isThere = audioTracks(engineStore.read().tracks).some(({ id }) => id === track)
    if (isThere) void playback.chooseAudio(track)
  },
  chooseSubtitles({ track }) {
    const isThere = subtitleTracks(engineStore.read().tracks).some(({ id }) => id === track)
    if (track === null) void playback.chooseSubtitles('no')
    else if (isThere) void playback.chooseSubtitles(track)
    if (isThere && !engineStore.read().showsSubtitles) void playback.showSubtitles(true)
  },
  setSubtitleDelay: ({ seconds }) => playback.setSubtitleDelay(seconds),
  setSubtitleSize: ({ size }) => changeStyle({ size: limit(size, smallest, largest) }),
  setFullscreen: ({ isFullscreen }) => setFullscreen(isFullscreen),
  playQueued({ place }) {
    if (place < engineStore.read().queue.length) void playback.playQueued(place)
  },
  playAgain({ identifier }) {
    const entry = historyStore.read().entries.find((each) => each.identifier === identifier)
    if (entry) void playback.open([entry.film])
  },
  leaveFilm: () => leaveFilm(),
}

/** Without these nothing is done while the home page is open. */
const ALWAYS: Order['kind'][] = ['playAgain', 'setFullscreen']

export function obey(order: Order): void {
  if (!engineStore.read().isRunning && !ALWAYS.includes(order.kind)) return
  // Whoever sits before the screen sees what the phone did.
  wakeControls()
  void (doings[order.kind] as (order: Order) => unknown)(order)
}
