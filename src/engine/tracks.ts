import { codecName } from './codecs'
import type { Track } from './engineTypes'
import { channelName } from './soundFacts'

const UNKNOWN_LANGUAGES = ['', 'und', 'unknown', 'zxx']

export const audioTracks = (tracks: Track[]) => tracks.filter((track) => track.type === 'audio')
export const subtitleTracks = (tracks: Track[]) => tracks.filter((track) => track.type === 'sub')

export function chosenVideo(tracks: Track[]): Track | undefined {
  return tracks.find((track) => track.type === 'video' && track.selected && !track.albumart)
}

export function chosenAudio(tracks: Track[]): Track | undefined {
  return audioTracks(tracks).find((track) => track.selected)
}

/** The first or the second line of subtitles: mpv shows two at once when asked to. */
export function chosenSubtitles(tracks: Track[], line: 0 | 1 = 0): Track | undefined {
  const isOnLine = (track: Track) => (track['main-selection'] ?? 0) === line
  return subtitleTracks(tracks).find((track) => track.selected && isOnLine(track))
}

/** "jpn" as "Japanese", in the language of the page. */
export function languageName(code: string | undefined, language: string): string | null {
  if (!code || UNKNOWN_LANGUAGES.includes(code)) return null
  try {
    const name = new Intl.DisplayNames([language], { type: 'language' }).of(code)
    return name && name !== code ? name : code.toUpperCase()
  } catch {
    return code.toUpperCase()
  }
}

export interface TrackWords {
  main: string
  details: string[]
}

export function describeTrack(track: Track, language: string, fallback: string): TrackWords {
  const name = languageName(track.lang, language)
  const title = track.title?.trim() || null
  const sound = channelName(track['demux-channel-count'])
  const main = name ?? title ?? `${fallback} ${track.id}`
  const details = [title, codecName(track), sound]
  return { main, details: details.filter((each): each is string => !!each && each !== main) }
}
