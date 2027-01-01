import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { engineStore } from '../engine/engineStore'
import { onlyLatest } from '../engine/onlyLatest'
import { playback } from '../engine/playback'
import { limit } from '../text/numbers'
import { gatherSideways, isSideways } from './sidewaysWheel'

const { arrowSeconds, fineSeconds } = interfaceConfiguration
const seekNear = onlyLatest(playback.seekNear)
/** With Shift held, the bar moves a tenth as far as the pointer. */
const FINE_SHARE = 0.1

interface Seeking {
  /** Where the pointer is above the bar, as a share of the film. */
  hovered: number | null
  /** Where the film is being dragged to. */
  dragged: number | null
  press: (event: PointerEvent) => void
  move: (event: PointerEvent) => void
  release: (event: PointerEvent) => void
  leave: () => void
}

export function useSeeking(bar: RefObject<HTMLElement | null>, duration: number): Seeking {
  const [hovered, setHovered] = useState<number | null>(null)
  const [dragged, setDragged] = useState<number | null>(null)
  const lastX = useRef(0)

  function shareAt(x: number): number {
    const frame = bar.current?.getBoundingClientRect()
    return frame ? limit((x - frame.left) / frame.width, 0, 1) : 0
  }

  function moved(event: PointerEvent, from: number): number {
    if (!event.shiftKey) return shareAt(event.clientX)
    const width = bar.current?.getBoundingClientRect().width ?? 1
    return limit(from + ((event.clientX - lastX.current) / width) * FINE_SHARE, 0, 1)
  }

  useWheel(bar)

  return {
    hovered,
    dragged,
    press: (event) => {
      if (event.button !== 0 || duration <= 0) return
      event.currentTarget.setPointerCapture(event.pointerId)
      lastX.current = event.clientX
      const { position } = engineStore.read()
      setDragged(event.shiftKey ? position / duration : shareAt(event.clientX))
    },
    move: (event) => {
      if (dragged === null) return setHovered(shareAt(event.clientX))
      const next = moved(event, dragged)
      lastX.current = event.clientX
      setDragged(next)
      setHovered(next)
      seekNear(next * duration)
    },
    release: () => {
      if (dragged === null) return
      void playback.seekTo(dragged * duration)
      engineStore.change({ position: dragged * duration })
      setDragged(null)
    },
    leave: () => setHovered(null),
  }
}

/** React's own wheel listener may not hold back the page, so this one is added by hand. */
function useWheel(bar: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = bar.current
    if (!element) return
    const turnSideways = gatherSideways(
      (direction) => void playback.seekBy(direction * arrowSeconds),
    )
    function turn(event: WheelEvent) {
      event.preventDefault()
      event.stopPropagation()
      if (isSideways(event)) return turnSideways(event)
      // With Shift held, Windows sends the wheel sideways.
      const direction = Math.sign(event.deltaY || event.deltaX)
      void playback.seekBy(-direction * (event.shiftKey ? fineSeconds : arrowSeconds))
    }
    element.addEventListener('wheel', turn, { passive: false })
    return () => element.removeEventListener('wheel', turn)
  }, [bar])
}
