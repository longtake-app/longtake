/** The properties of mpv that the page follows, under mpv's own names. */
export interface Track {
  id: number
  type: 'video' | 'audio' | 'sub'
  title?: string
  lang?: string
  codec?: string
  'codec-profile'?: string
  selected?: boolean
  external?: boolean
  'external-filename'?: string
  default?: boolean
  forced?: boolean
  'hearing-impaired'?: boolean
  albumart?: boolean
  'main-selection'?: number
  'demux-channel-count'?: number
}

export interface Chapter {
  title?: string
  time: number
}

export interface QueueEntry {
  id?: number
  filename: string
  title?: string
  current?: boolean
  playing?: boolean
}

export interface VideoParameters {
  w?: number
  h?: number
  dw?: number
  dh?: number
  gamma?: string
  primaries?: string
  pixelformat?: string
  'hw-pixelformat'?: string
}

export interface AudioParameters {
  samplerate?: number
  'channel-count'?: number
}

/** The room for the picture, and what is left free on its right, left and bottom. */
export interface ScreenSize {
  w?: number
  h?: number
  mr?: number
  ml?: number
  mt?: number
  mb?: number
}

export interface VideoFilter {
  name: string
  enabled?: boolean
  params?: Record<string, string>
}

export interface EngineState {
  isRunning: boolean
  isStarting: boolean
  isPaused: boolean
  isIdle: boolean
  isAtEnd: boolean
  isWaiting: boolean
  position: number
  duration: number
  bufferedUntil: number
  volume: number
  isMuted: boolean
  speed: number
  file: string | null
  title: string
  tracks: Track[]
  chapters: Chapter[]
  chapter: number
  queue: QueueEntry[]
  subtitleDelay: number
  subtitlePosition: number
  /** Of the subtitles and of the second ones, as they stand on the film now. */
  firstLines: number
  secondLines: number
  showsSubtitles: boolean
  audioDelay: number
  repeatsFile: boolean
  /** The part that is played again and again, once both ends are marked. */
  repeatFrom: number | null
  repeatUntil: number | null
  aspect: string
  fillsScreen: number
  brightness: number
  contrast: number
  saturation: number
  hardwareDecoder: string | null
  video: VideoParameters | null
  videoBitRate: number | null
  sound: AudioParameters | null
  soundBitRate: number | null
  screen: VideoParameters | null
  screenSize: ScreenSize | null
  frameRate: number | null
  shaders: string[]
  filters: VideoFilter[]
  problem: EngineProblem | null
}

export interface EngineProblem {
  reason: string
  /** Set when the mpv of this PC is older than what is needed. */
  installed?: string
  needed?: string
}

export interface EngineNews {
  properties: Record<string, unknown>
  events: { event: string; reason?: string; file_error?: string }[]
}
