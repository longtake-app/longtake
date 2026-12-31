/**
 * What a page of an extension can use to speak with Longtake.
 *
 * Load it with `<script src="/host/longtake.js"></script>`; it puts `longtake` on the window. Every
 * call that asks for something returns a promise, which fails when the permission for it is not in
 * `extension.json`.
 *
 * @packageDocumentation
 */

/** A chapter of the film. */
export interface Chapter {
  title: string | null
  /** Where it begins, in seconds. */
  time: number
}

/** What is playing now. */
export interface Playback {
  title: string
  /** The file or the address, or null when nothing is open. */
  file: string | null
  /** In seconds. */
  position: number
  /** In seconds. */
  duration: number
  isPaused: boolean
  /** 1 is the usual speed. */
  speed: number
  /** From 0 to 100. */
  volume: number
  chapters: Chapter[]
}

/** One film of the queue. */
export interface QueueEntry {
  file: string
  title: string | null
  isCurrent: boolean
}

/** See and change what plays next. Permission: `queue`. */
export interface Queue {
  read(): Promise<QueueEntry[]>
  /** Plays the film at this place. The first place is 0. */
  play(place: number): Promise<void>
  remove(place: number): Promise<void>
  /** Adds an address of the web at the end. Files of the person cannot be added. */
  add(address: string): Promise<void>
}

/** What the person was looking for subtitles for. */
export interface SubtitleWish {
  title: string
  /** In seconds. */
  duration: number
  /** The language of the player, such as `th`. */
  language: string
}

/** Subtitles to choose from. */
export interface FoundSubtitles {
  /** Yours; it comes back to `fetch`. */
  identifier: string
  title: string
  /** Such as `th` or `pt-BR`; it decides which flag is shown. */
  language?: string
  /** A second, quieter line. */
  detail?: string
}

/** The words of the subtitles that were chosen. */
export interface SubtitleContent {
  content: string
  /** The ending a file of it would have, such as `srt` or `ass`. */
  kind: string
}

/** Where subtitles are to be had. */
export interface SubtitleSource {
  search(wish: SubtitleWish): Promise<FoundSubtitles[]> | FoundSubtitles[]
  fetch(chosen: { identifier: string }): Promise<SubtitleContent> | SubtitleContent
}

/** A value of a property of mpv. */
export type EngineValue = string | number | boolean | object | null

/**
 * mpv itself. Permission: `engine`. Which properties and commands there are is listed in
 * `config/extension-engine.json`; the manual of mpv says what they mean.
 */
export interface Engine {
  read(name: string): Promise<EngineValue>
  set(name: string, value: string | number | boolean): Promise<void>
  run(command: string, ...options: (string | number | boolean)[]): Promise<void>
}

export interface Longtake {
  /**
   * Calls `listener` at once and with every change, up to four times a second. Gives back a
   * function that ends it. Permission: `readPlayback`.
   */
  onPlayback(listener: (playback: Playback) => void): () => void
  /** Permission: `controlPlayback`. */
  play(): Promise<void>
  /** Permission: `controlPlayback`. */
  pause(): Promise<void>
  /** Permission: `controlPlayback`. */
  seek(seconds: number): Promise<void>
  /** From 0 to 100. Permission: `controlPlayback`. */
  setVolume(volume: number): Promise<void>
  /** Shows up to 120 letters for a moment. Permission: `controlPlayback`. */
  showMessage(text: string): Promise<void>
  /** What was written last, or an empty object. Permission: `storage`. */
  readStorage(): Promise<Record<string, unknown>>
  /** Takes the place of what was there, up to one megabyte. Permission: `storage`. */
  writeStorage(content: Record<string, unknown>): Promise<void>
  /**
   * Calls `run` when the person starts this command, from the card of the extension or with its
   * key. The command has to be in `extension.json`. Permission: `commands`.
   */
  onCommand(identifier: string, run: () => void): void
  queue: Queue
  /** Has to be called by the page over the film. Permission: `subtitles`. */
  offerSubtitles(source: SubtitleSource): void
  engine: Engine
}

declare global {
  const longtake: Longtake
  interface WindowEventMap {
    /** The player has greeted the page: colours are set, and requests are answered from now on. */
    'longtake-ready': CustomEvent<{ language: string }>
  }
}
