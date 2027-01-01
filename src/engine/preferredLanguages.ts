import { settingsStore } from '../settings/settingsStore'
import { engineStore } from './engineStore'
import type { Track } from './engineTypes'
import { command, playback } from './playback'
import { audioTracks, chosenAudio, chosenSubtitles, subtitleTracks } from './tracks'

/** "jpn", "ja-JP" and "ja" are one language. */
export function plainLanguage(code: string | undefined): string | null {
  try {
    return code ? new Intl.Locale(code.replaceAll('_', '-')).language : null
  } catch {
    return null
  }
}

/** The first track of the language wanted most. Nothing when the film has none of them. */
export function trackFor(languages: string[], tracks: Track[]): Track | undefined {
  const inOrder = languages.map((language) =>
    tracks.find((track) => plainLanguage(track.lang) === plainLanguage(language)),
  )
  return inOrder.find(Boolean)
}

/** mpv keeps to them for the films that follow; the one that plays now changes at once. */
export async function applyLanguages(): Promise<void> {
  const { isRunning, tracks } = engineStore.read()
  if (!isRunning) return
  const { audioLanguages, subtitleLanguages } = settingsStore.read()
  await command('set_property', 'alang', audioLanguages.join())
  await command('set_property', 'slang', subtitleLanguages.join())
  const sound = trackFor(audioLanguages, audioTracks(tracks))
  const words = trackFor(subtitleLanguages, subtitleTracks(tracks))
  if (sound && sound.id !== chosenAudio(tracks)?.id) await playback.chooseAudio(sound.id)
  if (words && words.id !== chosenSubtitles(tracks)?.id) await playback.chooseSubtitles(words.id)
}
