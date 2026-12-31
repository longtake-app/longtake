import { useRef, type KeyboardEvent, type PointerEvent } from 'react'

import { limit, rounded } from '../text/numbers'
import styles from './Slider.module.css'

interface SliderProperties {
  label: string
  value: number
  lowest: number
  highest: number
  step: number
  onChange: (value: number) => void
  /** Where the filled part begins, for values that go both ways. */
  origin?: number
  valueText?: string
}

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }

export function Slider(properties: SliderProperties) {
  const { label, value, lowest, highest, step, onChange, origin = lowest, valueText } = properties
  const track = useRef<HTMLDivElement>(null)
  const share = (each: number) => (limit(each, lowest, highest) - lowest) / (highest - lowest)
  const [start, end] = [share(origin), share(value)].sort((one, other) => one - other)

  function choose(next: number) {
    const onStep = rounded(Math.round(next / step) * step)
    if (onStep !== value) onChange(limit(onStep, lowest, highest))
  }

  function follow(event: PointerEvent<HTMLDivElement>) {
    const frame = track.current?.getBoundingClientRect()
    if (!frame || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    choose(lowest + limit((event.clientX - frame.left) / frame.width, 0, 1) * (highest - lowest))
  }

  function press(event: KeyboardEvent) {
    const { key: pressed } = event
    const direction = STEPS[pressed]
    if (!direction) return
    event.preventDefault()
    choose(value + direction * step)
  }

  return (
    <div
      className={styles.area}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={lowest}
      aria-valuemax={highest}
      aria-valuenow={rounded(value)}
      aria-valuetext={valueText}
      onKeyDown={press}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        follow(event)
      }}
      onPointerMove={follow}
    >
      <div ref={track} className={styles.track}>
        <div
          className={styles.fill}
          style={{ left: `${start! * 100}%`, width: `${(end! - start!) * 100}%` }}
        />
        <div className={styles.thumb} style={{ left: `${share(value) * 100}%` }} />
      </div>
    </div>
  )
}
