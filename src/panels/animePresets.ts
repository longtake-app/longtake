import presetConfiguration from '../../config/picture-presets.json'
import { shell } from '../bridge/shell'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { createStore } from '../state/createStore'
import { fileName } from '../text/fileNames'

export interface AnimePreset {
  identifier: string
  /** The shader files with their whole paths. */
  files: string[]
}

/** The name of its rule in the settings, beside those of the effects that are extensions. */
export const ANIME = 'anime'

const namesOf = (files: string[]) => files.map((file) => fileName(file).toLowerCase())
const known = new Set(presetConfiguration.presets.flatMap(({ files }) => namesOf(files)))
const isOfPreset = (file: string) => known.has(fileName(file).toLowerCase())

/** Kept, so that the page stands as it was when somebody comes back to it. */
export const animeStore = createStore<{ presets: AnimePreset[] }>({ presets: [] })

/** Those whose shaders lie in the person's own mpv folder. */
export async function findAnimePresets(): Promise<void> {
  const { folder, presets } = presetConfiguration
  const found = await shell().invoke<(string[] | null)[]>('personal_shaders', {
    folder,
    sets: presets.map(({ files }) => files),
  })
  const usable = presets.flatMap(({ identifier }, position) => {
    const files = found[position]
    return files ? [{ identifier, files }] : []
  })
  animeStore.change({ presets: usable })
}

/** The preset whose shaders are on, whoever switched them on: this page, a key or mpv.conf. */
export function currentPreset(presets: AnimePreset[], shaders: string[]): string | null {
  const active = namesOf(shaders.filter(isOfPreset)).join()
  return presets.find(({ files }) => namesOf(files).join() === active)?.identifier ?? null
}

export async function chooseAnimePreset(preset: AnimePreset | null): Promise<void> {
  const active = engineStore.read().shaders.filter(isOfPreset)
  for (const file of active) await playback.removeShader(file)
  for (const file of preset?.files ?? []) await playback.addShader(file)
}
