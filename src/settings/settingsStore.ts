import shipped from '../../config/settings.json'
import { shell } from '../bridge/shell'
import type { EffectRule } from '../effects/effectRules'
import type { SubtitleStyle } from '../subtitles/subtitleStyle'
import { createStore } from '../state/createStore'

export interface Settings {
  /** The first questions were answered, or a film was opened without them. */
  isSetUp: boolean
  language: string
  theme: string
  accent: string
  motion: 'automatic' | 'full' | 'reduced'
  /** What is behind an open panel: nothing, the film, or the film as through frosted glass. */
  panelBackground: 'solid' | 'clear' | 'frosted'
  enginePath: string | null
  usesPersonalConfiguration: boolean
  fillsQueueFromFolder: boolean
  resumes: boolean
  /** The history leaves out what lies in them. */
  unrecordedFolders: string[]
  hideControlsSeconds: number
  skipSeconds: number
  showsPreview: boolean
  introduction: 'button' | 'automatic' | 'off'
  /** The one wanted most first. With none, mpv.conf and mpv decide. */
  audioLanguages: string[]
  subtitleLanguages: string[]
  showsNextEpisode: boolean
  showsPictureFacts: boolean
  showsTaskbarProgress: boolean
  staysOnTop: boolean
  volume: number | null
  personalKeysFirst: boolean
  matchesHdrToScreen: boolean
  checksUpdates: boolean
  updatesEngineItself: boolean
  updatesProgramItself: boolean
  updateChannel: 'stable' | 'beta'
  /** In milliseconds since 1970. */
  updatesCheckedAt: number
  /** What was changed of the look of subtitles. The rest is as mpv.conf says. */
  subtitleStyle: Partial<SubtitleStyle>
  /** The preset that comes by itself, or nothing: then mpv.conf and the person decide. */
  animePreset: string | null
  /** By the identifier of an effect. One without a rule works for every film. */
  effectRules: Record<string, EffectRule>
  extensions: Record<string, { isEnabled?: boolean; updatesItself?: boolean }>
}

export const settingsStore = createStore<Settings>(shipped as unknown as Settings)

export async function readSettings(): Promise<void> {
  settingsStore.change(await shell().invoke<Settings>('settings_read'))
}

let latest = 0

/**
 * Shown at once; when it cannot be kept, what was there before comes back. While a hand moves a
 * slider only the last answer counts: an earlier one would take it back to where it was.
 */
export async function changeSettings(changes: Partial<Settings>): Promise<void> {
  const before = settingsStore.read()
  latest += 1
  const number = latest
  settingsStore.change(changes)
  try {
    const kept = await shell().invoke<Settings>('settings_change', { changes })
    if (number === latest) settingsStore.change(kept)
  } catch (problem) {
    if (number === latest) settingsStore.change(before)
    throw problem
  }
}
