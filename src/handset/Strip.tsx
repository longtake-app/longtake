import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'

import { limit } from '../text/numbers'

interface StripProperties {
  className: string | undefined
  label: string
  /** From 0 to 1. */
  share: number
  valueText: string
  step: number
  /** While the finger moves. */
  onMove: (share: number) => void
  /** Once it lets go. */
  onLeave: (share: number) => void
  children?: ReactNode
}

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }

/**
 * A line that a finger draws along. It moves by as much as the finger does and not to where it was
 * put down: a touch on the way to another button changes nothing. A tap goes to its place.
 */
export function Strip(properties: StripProperties) {
  const { className, label, share, valueText, step, onMove, onLeave, children } = properties
  const held = useRef<{ x: number; share: number; now: number; hasMoved: boolean } | null>(null)
  const [isHeld, setIsHeld] = useState(false)

  function begin(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
    held.current = { x: event.clientX, share, now: share, hasMoved: false }
    setIsHeld(true)
  }

  function follow(event: PointerEvent<HTMLDivElement>) {
    const from = held.current
    if (!from) return
    const moved = (event.clientX - from.x) / event.currentTarget.clientWidth
    if (!from.hasMoved && Math.abs(event.clientX - from.x) < 4) return
    from.hasMoved = true
    from.now = limit(from.share + moved, 0, 1)
    onMove(from.now)
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    const from = held.current
    if (!from) return
    held.current = null
    setIsHeld(false)
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const isTap = !from.hasMoved && event.type === 'pointerup'
    onLeave(isTap ? limit((event.clientX - left) / width, 0, 1) : from.now)
  }

  function press(event: KeyboardEvent) {
    const { key: pressed } = event
    const direction = STEPS[pressed]
    if (!direction) return
    event.preventDefault()
    onLeave(limit(share + direction * step, 0, 1))
  }

  return (
    <div
      className={className}
      data-held={isHeld}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      aria-valuetext={valueText}
      onPointerDown={begin}
      onPointerMove={follow}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={press}
    >
      {children}
    </div>
  )
}
