import interfaceConfiguration from '../../config/interface.json'
import { shell } from '../bridge/shell'
import { createStore } from '../state/createStore'
import type { EngineProblem, EngineNews, EngineState } from './engineTypes'
import { readProperties } from './readProperties'

const AT_REST: EngineState = {
  isRunning: false,
  isStarting: false,
  isPaused: false,
  isIdle: true,
  isAtEnd: false,
  isWaiting: false,
  position: 0,
  duration: 0,
  bufferedUntil: 0,
  volume: 100,
  isMuted: false,
  speed: 1,
  file: null,
  title: '',
  tracks: [],
  chapters: [],
  chapter: -1,
  queue: [],
  subtitleDelay: 0,
  subtitlePosition: 100,
  firstLines: 0,
  secondLines: 0,
  showsSubtitles: true,
  audioDelay: 0,
  repeatsFile: false,
  repeatFrom: null,
  repeatUntil: null,
  aspect: '-1',
  fillsScreen: 0,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hardwareDecoder: null,
  video: null,
  videoBitRate: null,
  sound: null,
  soundBitRate: null,
  screen: null,
  screenSize: null,
  frameRate: null,
  shaders: [],
  filters: [],
  problem: null,
}

export const engineStore = createStore<EngineState>(AT_REST)

/** mpv goes on talking while it ends: what it says after it was let go must not bring it back. */
let isLetGo = false

function hear({ properties, events }: EngineNews) {
  if (isLetGo) return
  const failure = events.find((event) => event.event === 'end-file' && event.reason === 'error')
  const isOpened = events.some((event) => event.event === 'file-loaded')
  engineStore.change({
    ...readProperties(properties),
    isRunning: true,
    ...(isOpened && { isStarting: false, problem: null }),
    ...(failure && { isStarting: false, problem: { reason: failure.file_error ?? 'unknown' } }),
  })
}

export async function followEngine(): Promise<void> {
  await shell().listen<EngineNews>('engine-news', hear)
  await shell().listen('engine-starting', markStarting)
  await shell().listen<EngineProblem>('engine-failed', markFailed)
  await shell().listen('engine-ended', markStopped)
}

function markStarting(): void {
  isLetGo = false
  const { isRunning } = engineStore.read()
  engineStore.change({ ...(!isRunning && AT_REST), isStarting: true, problem: null })
}

function markFailed(problem: EngineProblem): void {
  engineStore.change({ isStarting: false, problem })
}

/** What was known of the film stays until the controls that show it have faded away. */
export function markStopped(): void {
  isLetGo = true
  engineStore.change({ isRunning: false, isStarting: false })
  setTimeout(() => {
    const { isRunning, isStarting } = engineStore.read()
    if (!isRunning && !isStarting) engineStore.change(AT_REST)
  }, interfaceConfiguration.farewellMilliseconds)
}
