import { shell } from '../bridge/shell'
import { limit } from '../text/numbers'
import { engineStore, markStopped } from './engineStore'
import { currentRemote } from './remote'

type Word = string | number | boolean

export function command(...words: Word[]): Promise<unknown> {
  return shell()
    .invoke('engine_command', { command: words })
    .catch((problem: unknown) => console.warn(words, problem))
}

const set = (property: string, value: Word) => command('set_property', property, value)

/** The shell tells by itself that a film opens, and that it cannot. */
const start = (work: Promise<unknown>) => work.then(noProblem, noProblem)
const noProblem = () => undefined

const setPaused = (isPaused: boolean) =>
  currentRemote()?.setPaused(isPaused) ?? set('pause', isPaused)

const within = (seconds: number) => limit(seconds, 0, engineStore.read().duration)

export const playback = {
  open: (files: string[]) => start(shell().invoke('play_files', { files })),
  openAgain: () => start(shell().invoke('play_again')),
  stop: async () => {
    markStopped()
    await shell().invoke('stop_playing')
  },
  setPaused,
  togglePlaying: () => {
    const { isAtEnd, isPaused } = engineStore.read()
    if (isAtEnd) void command('seek', 0, 'absolute')
    return setPaused(isAtEnd ? false : !isPaused)
  },
  seekTo: (seconds: number) =>
    currentRemote()?.seekTo(seconds) ?? command('seek', seconds, 'absolute+exact'),
  /** While the hand still moves. A television is asked only when it lets go. */
  seekNear: (seconds: number) =>
    currentRemote() ? Promise.resolve() : command('seek', seconds, 'absolute+keyframes'),
  seekBy: (seconds: number) =>
    currentRemote()?.seekTo(within(engineStore.read().position + seconds)) ??
    command('seek', seconds, 'relative+exact'),
  seekToShare: (share: number) =>
    currentRemote()?.seekTo(share * engineStore.read().duration) ??
    command('seek', share * 100, 'absolute-percent+exact'),
  nextFrame: () => command('frame-step'),
  previousFrame: () => command('frame-back-step'),
  nextFilm: () => command('playlist-next'),
  previousFilm: () => command('playlist-prev'),
  playQueued: (position: number) => command('playlist-play-index', position),
  removeQueued: (position: number) => command('playlist-remove', position),
  addToQueue: (file: string) => command('loadfile', file, 'append'),
  setVolume: (volume: number) => set('volume', volume),
  setMuted: (isMuted: boolean) => set('mute', isMuted),
  setSpeed: (speed: number) => set('speed', speed),
  chooseAudio: (track: number | 'no') => set('aid', track),
  chooseSubtitles: (track: number | 'no') => set('sid', track),
  chooseSecondSubtitles: (track: number | 'no') => set('secondary-sid', track),
  addSubtitles: (file: string) => command('sub-add', file, 'select'),
  addAudio: (file: string) => command('audio-add', file, 'select'),
  showSubtitles: (areShown: boolean) => set('sub-visibility', areShown),
  setSubtitleDelay: (seconds: number) => set('sub-delay', seconds),
  setSubtitlePosition: (position: number) => set('sub-pos', position),
  setAudioDelay: (seconds: number) => set('audio-delay', seconds),
  repeatFile: (repeats: boolean) => set('loop-file', repeats ? 'inf' : 'no'),
  /** The first press marks the beginning, the second the end, the third lets go of both. */
  markRepeat: () => command('ab-loop'),
  setAspect: (aspect: string) => set('video-aspect-override', aspect),
  fillScreen: (fills: boolean) => set('panscan', fills ? 1 : 0),
  setPicture: (name: 'brightness' | 'contrast' | 'saturation', value: number) => set(name, value),
  addShader: (file: string) => command('change-list', 'glsl-shaders', 'append', file),
  removeShader: (file: string) => command('change-list', 'glsl-shaders', 'remove', file),
  takePicture: () => command('screenshot', 'subtitles'),
  pressKey: (key: string) => command('keypress', key),
}
