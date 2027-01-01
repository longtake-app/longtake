import type { EngineState } from './engineTypes'

type Reader = (value: unknown) => Partial<EngineState>

const isOn = (value: unknown) => value === true || value === 'yes'
const numberOr = (fallback: number) => (value: unknown) =>
  typeof value === 'number' ? value : fallback
const numberOrNothing = (value: unknown) => (typeof value === 'number' ? value : null)
const listOf = <Entry>(value: unknown) => (Array.isArray(value) ? (value as Entry[]) : [])
const objectOf = <Shape>(value: unknown) =>
  typeof value === 'object' && value !== null ? (value as Shape) : null

const linesOf = (value: unknown) =>
  typeof value === 'string' && value !== '' ? value.trim().split('\n').length : 0

/** What each property of mpv means for the page. */
const readers: Record<string, Reader> = {
  pause: (value) => ({ isPaused: isOn(value) }),
  'idle-active': (value) => ({ isIdle: isOn(value) }),
  'eof-reached': (value) => ({ isAtEnd: isOn(value) }),
  'paused-for-cache': (value) => ({ isWaiting: isOn(value) }),
  'time-pos': (value) => (typeof value === 'number' ? { position: Math.max(0, value) } : {}),
  duration: (value) => ({ duration: numberOr(0)(value) }),
  'demuxer-cache-time': (value) => ({ bufferedUntil: numberOr(0)(value) }),
  volume: (value) => ({ volume: numberOr(100)(value) }),
  mute: (value) => ({ isMuted: isOn(value) }),
  speed: (value) => ({ speed: numberOr(1)(value) }),
  path: (value) => ({ file: typeof value === 'string' ? value : null }),
  'media-title': (value) => ({ title: typeof value === 'string' ? value : '' }),
  'track-list': (value) => ({ tracks: listOf(value) }),
  'chapter-list': (value) => ({ chapters: listOf(value) }),
  chapter: (value) => ({ chapter: numberOr(-1)(value) }),
  playlist: (value) => ({ queue: listOf(value) }),
  'sub-delay': (value) => ({ subtitleDelay: numberOr(0)(value) }),
  'sub-pos': (value) => ({ subtitlePosition: numberOr(100)(value) }),
  'sub-text': (value) => ({ firstLines: linesOf(value) }),
  'secondary-sub-text': (value) => ({ secondLines: linesOf(value) }),
  'sub-visibility': (value) => ({ showsSubtitles: isOn(value) }),
  'audio-delay': (value) => ({ audioDelay: numberOr(0)(value) }),
  'loop-file': (value) => ({ repeatsFile: value === 'inf' || value === true }),
  'ab-loop-a': (value) => ({ repeatFrom: numberOrNothing(value) }),
  'ab-loop-b': (value) => ({ repeatUntil: numberOrNothing(value) }),
  'video-aspect-override': (value) => ({ aspect: String(value ?? '-1') }),
  panscan: (value) => ({ fillsScreen: numberOr(0)(value) }),
  brightness: (value) => ({ brightness: numberOr(0)(value) }),
  contrast: (value) => ({ contrast: numberOr(0)(value) }),
  saturation: (value) => ({ saturation: numberOr(0)(value) }),
  'hwdec-current': (value) => ({
    hardwareDecoder: typeof value === 'string' && value !== 'no' ? value : null,
  }),
  'video-params': (value) => ({ video: objectOf(value) }),
  'video-bitrate': (value) => ({ videoBitRate: numberOrNothing(value) }),
  'audio-params': (value) => ({ sound: objectOf(value) }),
  'audio-bitrate': (value) => ({ soundBitRate: numberOrNothing(value) }),
  'video-target-params': (value) => ({ screen: objectOf(value) }),
  'osd-dimensions': (value) => ({ screenSize: objectOf(value) }),
  'container-fps': (value) => ({ frameRate: typeof value === 'number' ? value : null }),
  'glsl-shaders': (value) => ({ shaders: listOf(value) }),
  vf: (value) => ({ filters: listOf(value) }),
}

export function readProperties(properties: Record<string, unknown>): Partial<EngineState> {
  return Object.entries(properties).reduce<Partial<EngineState>>(
    (changes, [name, value]) => ({ ...changes, ...readers[name]?.(value) }),
    {},
  )
}
