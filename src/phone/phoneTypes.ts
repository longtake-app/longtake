import type { ChapterKind } from '../engine/chapters'

/** What a phone is shown. `src-tauri/src/phone/scene.rs` lets nothing else through. */
export interface Scene {
  language: string
  theme: string
  accent: string
  skipSeconds: number
  volume: number
  isMuted: boolean
  isFullscreen: boolean
  film: SceneFilm | null
  history: SceneLeft[]
}

export interface SceneFilm {
  title: string
  position: number
  duration: number
  speed: number
  isPaused: boolean
  isWaiting: boolean
  skippable: ChapterKind | null
  hasPrevious: boolean
  hasNext: boolean
  sounds: SceneChoice[]
  subtitles: SceneChoice[]
  subtitleDelay: number
  subtitleSize: number | null
  queue: SceneQueued[]
}

export interface SceneChoice {
  track: number
  name: string
  details: string
  isChosen: boolean
}

export interface SceneQueued {
  place: number
  title: string
  isCurrent: boolean
}

export interface SceneLeft {
  identifier: string
  title: string
  position: number
  duration: number
  isWatched: boolean
}

/** What a phone can ask for. `src-tauri/src/phone/words.rs` hears nothing else. */
export type Order =
  | { kind: 'togglePlaying' | 'previousFilm' | 'nextFilm' | 'skip' | 'leaveFilm' }
  | { kind: 'seekTo' | 'seekBy' | 'setSubtitleDelay'; seconds: number }
  | { kind: 'setVolume'; volume: number }
  | { kind: 'setMuted'; isMuted: boolean }
  | { kind: 'chooseSound'; track: number }
  | { kind: 'chooseSubtitles'; track: number | null }
  | { kind: 'setSubtitleSize'; size: number }
  | { kind: 'setFullscreen'; isFullscreen: boolean }
  | { kind: 'playQueued'; place: number }
  | { kind: 'playAgain'; identifier: string }

export type Device = 'iphone' | 'ipad' | 'android' | 'other'

export interface Phone {
  number: number
  device: Device
  isHere: boolean
}

export interface PhoneCode {
  drawing: string
  size: number
  seconds: number
}

/** A picture of the film that plays, or the cover of one that can be gone on with. */
export type PicturePlace =
  { kind: 'moment'; seconds: number } | { kind: 'history'; identifier: string }
