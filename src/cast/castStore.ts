import { shell } from '../bridge/shell'
import { engineStore } from '../engine/engineStore'
import { command, playback } from '../engine/playback'
import { setRemote } from '../engine/remote'
import { createStore } from '../state/createStore'
import { styleStore } from '../subtitles/subtitleStyleStore'
import { plainTitle } from '../text/fileNames'
import { castChoices, originalKind } from './castPlan'

export interface Television {
  identifier: string
  name: string
  model: string
}

interface CastNews {
  isPaused: boolean
  isWaiting: boolean
  position: number
}

interface Cast {
  televisions: Television[]
  isSearching: boolean
  hasSearched: boolean
  /** The one that plays now, or is about to. */
  television: Television | null
  isWaiting: boolean
  isConverted: boolean
  problem: string | null
}

export const castStore = createStore<Cast>({
  televisions: [],
  isSearching: false,
  hasSearched: false,
  television: null,
  isWaiting: false,
  isConverted: false,
  problem: null,
})

/** The film that the television was given. */
let given: string | null = null

export async function findTelevisions(): Promise<void> {
  if (castStore.read().isSearching) return
  castStore.change({ isSearching: true, problem: null })
  try {
    castStore.change({ televisions: await shell().invoke<Television[]>('cast_find') })
  } catch (reason) {
    castStore.change({ problem: String(reason) })
  } finally {
    castStore.change({ isSearching: false, hasSearched: true })
  }
}

const remote = {
  setPaused: (isPaused: boolean) => {
    engineStore.change({ isPaused })
    return shell().invoke(isPaused ? 'cast_pause' : 'cast_play')
  },
  seekTo: (seconds: number) => {
    engineStore.change({ position: seconds })
    castStore.change({ isWaiting: true })
    return shell().invoke('cast_seek', { seconds })
  },
}

/** mpv waits here with the picture dark while the television plays, and takes over again later. */
export async function beginCast(television: Television): Promise<void> {
  const film = engineStore.read()
  const kind = originalKind(film)
  given = film.file
  castStore.change({ television, isWaiting: true, isConverted: kind === null, problem: null })
  await command('set_property', 'pause', true)
  setRemote(remote)
  const wish = {
    title: plainTitle(film.title),
    duration: film.duration,
    position: film.position,
    originalKind: kind,
    choices: castChoices(film, styleStore.read().current),
  }
  try {
    await shell().invoke('cast_begin', { television: television.identifier, wish })
  } catch (reason) {
    letGo(String(reason))
  }
}

function letGo(problem: string | null) {
  const { position } = engineStore.read()
  given = null
  setRemote(null)
  castStore.change({ television: null, isWaiting: false, problem })
  void playback.seekTo(position)
}

export async function stopCast(): Promise<void> {
  await shell().invoke('cast_stop')
  letGo(null)
}

function hear({ isPaused, isWaiting, position }: CastNews) {
  if (!castStore.read().television) return
  castStore.change({ isWaiting })
  engineStore.change({ isPaused, position })
}

function end(isFinished: boolean) {
  if (!castStore.read().television) return
  const { queue } = engineStore.read()
  const isLast = queue.at(-1)?.current === true || queue.length < 2
  // The next film goes to the same television, as it would have gone on here.
  if (isFinished && !isLast) void playback.nextFilm()
  else letGo(null)
}

/** Another film was opened here, by whatever way: the television gets it too. */
function followFilm() {
  const { file, duration, isRunning } = engineStore.read()
  const { television } = castStore.read()
  if (!television) return
  if (!isRunning) return void stopCast()
  if (file && file !== given && duration > 0) void beginCast(television)
}

export async function followCast(): Promise<void> {
  await shell().listen<CastNews>('cast-news', hear)
  await shell().listen<boolean>('cast-ended', end)
  await shell().listen<string>('cast-failed', (problem) => {
    if (castStore.read().television) letGo(problem)
  })
  engineStore.subscribe(followFilm)
}
