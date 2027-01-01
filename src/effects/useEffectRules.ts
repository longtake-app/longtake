import { useEffect } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { engineStore } from '../engine/engineStore'
import type { VideoParameters } from '../engine/engineTypes'
import { playback } from '../engine/playback'
import { extensionStore } from '../extensions/extensionStore'
import type { Extension } from '../extensions/extensionTypes'
import {
  ANIME,
  animeStore,
  chooseAnimePreset,
  currentPreset,
  findAnimePresets,
} from '../panels/animePresets'
import { settingsStore } from '../settings/settingsStore'
import { fits, WITHOUT_LIMITS, type EffectRule } from './effectRules'

const isActive = (file: string) =>
  engineStore.read().shaders.some((each) => each.toLowerCase() === file.toLowerCase())

/** An effect without a rule is mpv's from the start, and is left alone here. */
async function applyRule(
  effect: Extension,
  rule: EffectRule,
  file: string,
  video: VideoParameters,
) {
  const isWanted = fits(rule, file, video)
  for (const name of effect.files) {
    const shader = `${effect.folder}\\${name}`
    if (isActive(shader) === isWanted) continue
    await (isWanted ? playback.addShader(shader) : playback.removeShader(shader))
  }
}

async function applyAnime(wanted: string, rule: EffectRule, file: string, video: VideoParameters) {
  if (animeStore.read().presets.length === 0) await findAnimePresets()
  const { presets } = animeStore.read()
  const preset = presets.find(({ identifier }) => identifier === wanted) ?? null
  const next = preset && fits(rule, file, video) ? preset : null
  const now = currentPreset(presets, engineStore.read().shaders)
  if (now !== (next?.identifier ?? null)) await chooseAnimePreset(next)
}

/** With every film, and whenever a rule changes: switches on what is meant for it. */
export function useEffectRules(): void {
  const file = engineStore.use((engine) => engine.file)
  const video = engineStore.use((engine) => engine.video)
  const extensions = extensionStore.use((store) => store.extensions)
  const rules = settingsStore.use((settings) => settings.effectRules)
  const animePreset = settingsStore.use((settings) => settings.animePreset)
  const { h: height, gamma } = video ?? {}
  useEffect(() => {
    if (!file || !height) return
    const film = { h: height, gamma }
    // A profile in mpv.conf answers to the same film, and has the word before this.
    const timer = setTimeout(() => {
      for (const effect of extensions) {
        const rule = rules[effect.identifier]
        if (effect.kind !== 'effect' || !effect.isEnabled || !rule) continue
        void applyRule(effect, rule, file, film)
      }
      if (animePreset) void applyAnime(animePreset, rules[ANIME] ?? WITHOUT_LIMITS, file, film)
    }, interfaceConfiguration.effectRules.settleMilliseconds)
    return () => clearTimeout(timer)
  }, [file, height, gamma, extensions, rules, animePreset])
}
