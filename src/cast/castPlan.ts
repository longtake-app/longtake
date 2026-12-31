import configuration from '../../config/cast.json'
import type { EngineState } from '../engine/engineTypes'
import { isHdr } from '../engine/pictureFacts'
import { chosenAudio, chosenSubtitles, chosenVideo } from '../engine/tracks'
import type { EngineValues } from '../subtitles/subtitleStyle'
import { ending } from '../text/fileNames'

export interface CastChoices {
  sound: number | null
  subtitles: number | null
  subtitleFile: string | null
  isHdr: boolean
  style: string[]
}

type Film = Pick<EngineState, 'file' | 'tracks' | 'video'>

const { original } = configuration
const kinds: Record<string, string> = original.kinds

/**
 * What kind of file the television gets as it is, or null when it has to be converted: it knows a
 * few formats only, plays the first sound, and draws no subtitles of a file.
 */
export function originalKind({ file, tracks }: Film): string | null {
  const [video, sound] = [chosenVideo(tracks), chosenAudio(tracks)]
  const firstSound = tracks.find((track) => track.type === 'audio')
  const isKnown =
    original.videoCodecs.includes(video?.codec ?? '') &&
    (!firstSound || original.audioCodecs.includes(sound?.codec ?? ''))
  const isAsChosen = sound === firstSound && !chosenSubtitles(tracks)
  const isFile = file !== null && !file.includes('://')
  return isFile && isKnown && isAsChosen ? (kinds[ending(file)] ?? null) : null
}

const asOption = ([name, value]: [string, string | number | boolean]) =>
  `--${name}=${typeof value === 'boolean' ? (value ? 'yes' : 'no') : value}`

export function castChoices({ tracks, video }: Film, style: EngineValues): CastChoices {
  const subtitles = chosenSubtitles(tracks)
  return {
    sound: chosenAudio(tracks)?.id ?? null,
    subtitles: subtitles?.id ?? null,
    subtitleFile: subtitles?.['external-filename'] ?? null,
    isHdr: isHdr(video),
    style: Object.entries(style).map(asOption),
  }
}
