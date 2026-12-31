import { shell } from '../bridge/shell'
import { playback } from '../engine/playback'
import { say } from '../language/words'
import { programStore } from '../settings/programStore'
import { ending } from '../text/fileNames'

export async function chooseFilms(): Promise<string[]> {
  const { video, audio } = programStore.read().fileKinds
  const name = say('welcome.open')
  return shell().chooseFiles({ title: name, name, endings: [...video, ...audio] })
}

export async function openFilms(): Promise<void> {
  const files = await chooseFilms()
  if (files.length > 0) await playback.open(files)
}

export async function addSubtitleFiles(): Promise<void> {
  const endings = programStore.read().fileKinds.subtitles
  const files = await shell().chooseFiles({
    title: say('tracks.addSubtitles'),
    name: say('tracks.subtitleFiles'),
    endings,
  })
  for (const file of files) await playback.addSubtitles(file)
}

export async function addSoundFiles(): Promise<void> {
  const files = await shell().chooseFiles({
    title: say('tracks.addSound'),
    name: say('tracks.soundFiles'),
    endings: programStore.read().fileKinds.audio,
  })
  for (const file of files) await playback.addAudio(file)
}

/** Subtitles dropped on a film belong to it; anything else is played. */
export async function takeDropped(files: string[], isPlaying: boolean): Promise<void> {
  const { subtitles } = programStore.read().fileKinds
  const isSubtitle = (file: string) => subtitles.includes(ending(file))
  const films = files.filter((file) => !isSubtitle(file))
  if (films.length > 0) return playback.open(films)
  if (isPlaying) for (const file of files) await playback.addSubtitles(file)
}
