import { useEffect, type RefObject } from 'react'

import { engineStore } from '../engine/engineStore'
import type { ScreenSize } from '../engine/engineTypes'
import { playback } from '../engine/playback'
import { createStore } from '../state/createStore'

/** How long mpv may take to repeat a place that was given to it. */
const ECHO_MILLISECONDS = 1000

/**
 * `own` is where the person put them, whatever the dock does, and `lift` how far they stand above
 * it now, both in hundredths of the window.
 */
export const liftStore = createStore({ own: 100, lift: 0 })

const given = new Map<number, number>()

function give(): void {
  const { own, lift } = liftStore.read()
  given.set(own - lift, Date.now())
  void playback.setSubtitlePosition(own - lift)
}

/** Sets the place the person wants, and keeps them above the dock while it is there. */
export function placeSubtitles(own: number): void {
  liftStore.change({ own })
  give()
}

/**
 * What mpv says is late while the subtitles glide, and by then they stand elsewhere. Only a place
 * that was not given from here comes from the person: from mpv.conf, or from a key of mpv.
 */
export function hearPlace(position: number): void {
  const isEcho = Date.now() - (given.get(position) ?? 0) < ECHO_MILLISECONDS
  if (!isEcho) liftStore.change({ own: position + liftStore.read().lift })
}

/** Beside a panel the film is smaller, and ends above the bottom of the window by this share. */
export function roomBelow(screen: ScreenSize | null): number {
  const { h: height = 0, ml: left = 0, mr: right = 0, mb: below = 0 } = screen ?? {}
  return height > 0 && right > left + 1 ? below / height : 0
}

function liftTo(lift: number) {
  if (lift === liftStore.read().lift) return
  liftStore.change({ lift })
  if (engineStore.read().isRunning) give()
}

/**
 * Nobody wants to choose between the controls and the subtitles: they make room for the dock and
 * go back when it is gone. Lines that have a place of their own in the picture stay there.
 */
export function useSubtitleLift(dock: RefObject<HTMLElement | null>, isDockShown: boolean): void {
  const isRunning = engineStore.use((engine) => engine.isRunning)
  const room = engineStore.use((engine) => roomBelow(engine.screenSize))
  const position = engineStore.use((engine) => engine.subtitlePosition)
  useEffect(() => hearPlace(position), [position])
  useEffect(() => {
    const covered = (dock.current?.offsetHeight ?? 0) / window.innerHeight - room
    const lift = isDockShown && isRunning ? Math.max(0, Math.round(covered * 100)) : 0
    liftTo(lift)
  }, [dock, isDockShown, isRunning, room])
  // Without a dock nothing is in their way.
  useEffect(() => () => liftTo(0), [])
}
