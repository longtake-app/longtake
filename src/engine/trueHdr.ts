import { shell } from '../bridge/shell'
import { settingsStore } from '../settings/settingsStore'
import { createStore } from '../state/createStore'
import { engineStore } from './engineStore'
import type { VideoFilter } from './engineTypes'
import { isTrueHdr } from './pictureFacts'

/** Null until the screen has been looked at. */
export const screenStore = createStore<{ isHdr: boolean | null }>({ isHdr: null })

/**
 * The filters as they should be on this screen, or null when they are so already. RTX Video HDR
 * makes a picture for an HDR screen; on another one the colours glare, so it rests there.
 */
export function filtersForScreen(filters: VideoFilter[], isHdr: boolean): VideoFilter[] | null {
  const isWrong = (filter: VideoFilter) => isTrueHdr(filter) && (filter.enabled ?? true) !== isHdr
  if (!filters.some(isWrong)) return null
  return filters.map((filter) => (isTrueHdr(filter) ? { ...filter, enabled: isHdr } : filter))
}

function settle() {
  const { isHdr } = screenStore.read()
  if (isHdr === null || !settingsStore.read().matchesHdrToScreen) return
  const { filters, isRunning } = engineStore.read()
  const wanted = isRunning ? filtersForScreen(filters, isHdr) : null
  if (!wanted) return
  // Shown at once, so that the same change is not asked for again while mpv makes it.
  engineStore.change({ filters: wanted })
  const command = ['set_property', 'vf', wanted]
  void shell().invoke('engine_command', { command }).catch(console.warn)
}

export async function followScreen(): Promise<void> {
  await shell().listen<{ isHdr: boolean }>('screen-changed', (screen) => screenStore.change(screen))
  screenStore.subscribe(settle)
  engineStore.subscribe(settle)
}
