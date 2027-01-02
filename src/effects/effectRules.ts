import { isHdr } from '../engine/pictureFacts'
import type { VideoParameters } from '../engine/engineTypes'
import { liesIn } from '../text/folders'
import { changeSettings, settingsStore } from '../settings/settingsStore'

/** For which films an effect works. */
export interface EffectRule {
  /** Only films below `folders`. With none chosen yet it works for no film. */
  isForFolders: boolean
  folders: string[]
  /** The most lines a film may have: one that is large already has little to gain. */
  highestLines: number | null
  skipsHdr: boolean
}

export const WITHOUT_LIMITS: EffectRule = {
  isForFolders: false,
  folders: [],
  highestLines: null,
  skipsHdr: false,
}

export function fits(rule: EffectRule, file: string, video: VideoParameters): boolean {
  if (rule.isForFolders && !rule.folders.some((folder) => liesIn(file, folder))) return false
  if (rule.highestLines !== null && (video.h ?? 0) > rule.highestLines) return false
  return !(rule.skipsHdr && isHdr(video))
}

const isWithoutLimits = (rule: EffectRule) =>
  !rule.isForFolders && rule.folders.length === 0 && !rule.highestLines && !rule.skipsHdr

/** One that limits nothing is not kept, so that the effect is simply on. */
export async function changeRule(name: string, changes: Partial<EffectRule>): Promise<void> {
  const { [name]: held, ...others } = settingsStore.read().effectRules
  const rule = { ...WITHOUT_LIMITS, ...held, ...changes }
  const effectRules = isWithoutLimits(rule) ? others : { ...others, [name]: rule }
  await changeSettings({ effectRules })
}
