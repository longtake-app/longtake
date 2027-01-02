import { page as phoneConfiguration } from '../../config/phone.json'
import { engineStore } from '../engine/engineStore'
import type { EngineState, QueueEntry, Track } from '../engine/engineTypes'
import { audioTracks, describeTrack, subtitleTracks } from '../engine/tracks'
import { currentLanguage, say } from '../language/words'
import { nextFilmOf } from '../player/nextFilm'
import { namedPart } from '../player/skippable'
import { settingsStore } from '../settings/settingsStore'
import { readStyle } from '../subtitles/subtitleStyle'
import { styleStore } from '../subtitles/subtitleStyleStore'
import { fileName, plainTitle } from '../text/fileNames'
import { rounded } from '../text/numbers'
import { historyStore } from '../welcome/historyStore'
import { viewStore } from '../window/viewStore'
import type { Scene, SceneChoice, SceneFilm, SceneLeft, SceneQueued } from './phoneTypes'

const { shownQueue, shownHistory, longestTitle } = phoneConfiguration

/** Only the name: where a film lies is nobody's business but this PC's. */
const titleOf = (path: string) => plainTitle(fileName(path)).slice(0, longestTitle)

function choiceOf(track: Track): SceneChoice {
  const { main, details } = describeTrack(track, currentLanguage(), say('tracks.track'))
  // The name of a file of its own may be a whole path.
  const plain = (text: string) => fileName(text).slice(0, longestTitle)
  return {
    track: track.id,
    name: plain(main),
    details: details.map(plain).join(' · '),
    isChosen: track.selected === true && (track['main-selection'] ?? 0) === 0,
  }
}

/** Those around the film that plays, where there are very many. */
function queueAround(queue: QueueEntry[]): SceneQueued[] {
  const current = queue.findIndex((entry) => entry.current === true)
  const last = Math.max(queue.length - shownQueue, 0)
  const first = Math.min(Math.max(current - Math.floor(shownQueue / 2), 0), last)
  return queue.slice(first, first + shownQueue).map((entry, offset) => ({
    place: first + offset,
    title: titleOf(entry.title ?? entry.filename),
    isCurrent: entry.current === true,
  }))
}

export function filmOf(engine: EngineState): SceneFilm | null {
  if (!engine.isRunning || !engine.file) return null
  const place = engine.queue.findIndex((entry) => entry.current === true)
  const { current: style } = styleStore.read()
  const hasNextOffer = settingsStore.read().showsNextEpisode && nextFilmOf(engine) !== null
  return {
    title: titleOf(engine.title),
    position: rounded(engine.position),
    duration: rounded(engine.duration),
    speed: engine.speed,
    isPaused: engine.isPaused || engine.isAtEnd,
    isWaiting: engine.isWaiting,
    skippable: namedPart(engine, hasNextOffer)?.kind ?? null,
    hasPrevious: place > 0,
    hasNext: place >= 0 && place < engine.queue.length - 1,
    sounds: audioTracks(engine.tracks).map(choiceOf),
    subtitles: subtitleTracks(engine.tracks).map(choiceOf),
    subtitleDelay: rounded(engine.subtitleDelay),
    subtitleSize: Object.keys(style).length > 0 ? readStyle(style).size : null,
    queue: queueAround(engine.queue),
  }
}

function historyShown(): SceneLeft[] {
  const { entries } = historyStore.read()
  return entries.slice(0, shownHistory).map((entry) => ({
    identifier: entry.identifier,
    title: titleOf(entry.title),
    position: rounded(entry.position),
    duration: rounded(entry.duration),
    isWatched: entry.isWatched,
  }))
}

export function sceneNow(): Scene {
  const engine = engineStore.read()
  const { theme, accent, skipSeconds } = settingsStore.read()
  const film = filmOf(engine)
  return {
    language: currentLanguage(),
    theme,
    accent,
    skipSeconds,
    volume: Math.round(engine.volume),
    isMuted: engine.isMuted,
    isFullscreen: viewStore.read().isFullscreen,
    film,
    history: film ? [] : historyShown(),
  }
}
