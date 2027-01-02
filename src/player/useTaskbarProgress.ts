import { useEffect } from 'react'

import { shell } from '../bridge/shell'
import { engineStore } from '../engine/engineStore'
import { settingsStore } from '../settings/settingsStore'

const WHOLE = 100

/** Shows on the icon in the taskbar how far the film is, and is told only what looks different. */
export function useTaskbarProgress(): void {
  const isWanted = settingsStore.use((settings) => settings.showsTaskbarProgress)
  const isPaused = engineStore.use((engine) => engine.isPaused || engine.isAtEnd)
  // None for a broadcast, which has no end.
  const percent = engineStore.use(({ position, duration }) =>
    duration > 0 ? Math.min(WHOLE, Math.floor((position / duration) * WHOLE)) : null,
  )

  useEffect(() => {
    const progress = isWanted && percent !== null ? { percent, isPaused } : null
    void shell().invoke('taskbar_progress_show', { progress })
  }, [isWanted, isPaused, percent])

  useEffect(() => () => void shell().invoke('taskbar_progress_show', { progress: null }), [])
}
