import { useEffect, type RefObject } from 'react'

import { engineStore } from '../engine/engineStore'
import type { ScreenSize } from '../engine/engineTypes'
import { playback } from '../engine/playback'
import { createStore } from '../state/createStore'

/** How far the subtitles stand above their own place now, in hundredths of the window. */
export const liftStore = createStore({ lift: 0 })

/** Where the person put them, whatever the dock does. */
export function ownPosition(position: number, lift: number): number {
  return position + lift
}

/** Sets the place the person wants, and keeps them above the dock while it is there. */
export function placeSubtitles(own: number): void {
  void playback.setSubtitlePosition(own - liftStore.read().lift)
}

/** Beside a panel the film is smaller, and ends above the bottom of the window by this share. */
export function roomBelow(screen: ScreenSize | null): number {
  const { h: height = 0, ml: left = 0, mr: right = 0, mb: below = 0 } = screen ?? {}
  return height > 0 && right > left + 1 ? below / height : 0
}

function liftTo(lift: number) {
  const { subtitlePosition, isRunning } = engineStore.read()
  if (lift === liftStore.read().lift) return
  if (!isRunning) return liftStore.change({ lift })
  const own = ownPosition(subtitlePosition, liftStore.read().lift)
  // Both change together, so that nobody sees the one without the other.
  liftStore.change({ lift })
  engineStore.change({ subtitlePosition: own - lift })
  void playback.setSubtitlePosition(own - lift)
}

/**
 * Nobody wants to choose between the controls and the subtitles: they make room for the dock and
 * go back when it is gone. Lines that have a place of their own in the picture stay there.
 */
export function useSubtitleLift(dock: RefObject<HTMLElement | null>, isDockShown: boolean): void {
  const isRunning = engineStore.use((engine) => engine.isRunning)
  const room = engineStore.use((engine) => roomBelow(engine.screenSize))
  useEffect(() => {
    const covered = (dock.current?.offsetHeight ?? 0) / window.innerHeight - room
    const lift = isDockShown && isRunning ? Math.max(0, Math.round(covered * 100)) : 0
    liftTo(lift)
  }, [dock, isDockShown, isRunning, room])
  // Without a dock nothing is in their way.
  useEffect(() => () => liftTo(0), [])
}
