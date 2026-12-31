import type { PointerEvent } from 'react'

import { limit } from '../text/numbers'

/** Tells where in an element the pressed pointer is, from 0 to 1 each way, also outside of it. */
export function pointerShare(tell: (across: number, down: number) => void) {
  function follow({ currentTarget, clientX, clientY, pointerId }: PointerEvent<HTMLElement>) {
    if (!currentTarget.hasPointerCapture(pointerId)) return
    const { left, top, width, height } = currentTarget.getBoundingClientRect()
    tell(limit((clientX - left) / width, 0, 1), limit((clientY - top) / height, 0, 1))
  }
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId)
      follow(event)
    },
    onPointerMove: follow,
  }
}
