import shipped from '../../config/settings.json'
import kept from '../../config/settings-kept.json'
import { applyLanguages } from '../engine/preferredLanguages'
import { chooseAnimePreset } from '../panels/animePresets'
import { forgetStyle } from '../subtitles/subtitleStyleStore'
import { forgetWhatWasFound } from './programUpdate'
import { changeSettings, settingsStore, type Settings } from './settingsStore'

/** Everything that somebody chose, but not what they own: history, extensions and their mpv. */
export async function resetSettings(): Promise<void> {
  const { animePreset, updateChannel } = settingsStore.read()
  const changes = Object.entries(shipped).filter(([name]) => !kept.includes(name))
  forgetStyle()
  await changeSettings(Object.fromEntries(changes) as Partial<Settings>)
  if (updateChannel !== shipped.updateChannel) forgetWhatWasFound()
  if (animePreset) await chooseAnimePreset(null)
  await applyLanguages()
}
