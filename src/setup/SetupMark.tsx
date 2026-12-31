import { useId, useLayoutEffect, useRef, useState } from 'react'

import styles from './SetupMark.module.css'
import { setupStore } from './setupStore'

const TURN = 'M176 372V150q0-56 49-30l176 94q46 25 0 50l-90 48'
const TAIL = 'M401 264 62 446'
/** The end of the turn lies under the tail, so that the two are seen as one line. */
const OVERLAP = Math.hypot(90, 48)

/** A page that is not drawn, as in a test, knows no lengths. */
const lengthOf = (path: SVGPathElement | null) => path?.getTotalLength?.() ?? 1

/** Only so much of a line is seen, and a line of no length is not a dot. */
function drawn(length: number, wanted: number) {
  const seen = Math.min(length, Math.max(0, wanted))
  const visibility = seen > 0 ? ('visible' as const) : ('hidden' as const)
  return { strokeDasharray: `${seen} ${length + 1}`, visibility }
}

/** The logo is the progress: its one line is drawn as far as the work has come. */
export function SetupMark() {
  const crossing = useId()
  const line = setupStore.use((state) => state.line)
  const isFilled = setupStore.use((state) => state.isFilled)
  const turn = useRef<SVGPathElement>(null)
  const tail = useRef<SVGPathElement>(null)
  const [lengths, setLengths] = useState({ turn: 1, tail: 1 })
  useLayoutEffect(() => {
    setLengths({ turn: lengthOf(turn.current), tail: lengthOf(tail.current) })
  }, [])
  const seen = line * (lengths.turn - OVERLAP + lengths.tail)
  const mask = `url(#${crossing})`
  return (
    <svg className={styles.mark} viewBox="0 0 1024 1024" data-filled={isFilled} aria-hidden="true">
      <mask id={crossing} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
        <path d="M0 0h512v512H0z" fill="white" />
        <path d="M280 326 62 446" stroke="black" strokeWidth="92" />
      </mask>
      <rect className={styles.tile} x="32" y="32" width="960" height="960" rx="224" />
      <g
        transform="translate(180 148) scale(1.33)"
        fill="none"
        strokeWidth="58"
        strokeLinejoin="round"
      >
        <g className={styles.way}>
          <path mask={mask} d={TURN} />
          <path d={TAIL} />
        </g>
        <g className={styles.line}>
          <path ref={turn} mask={mask} d={TURN} style={drawn(lengths.turn, seen)} />
          <path ref={tail} d={TAIL} style={drawn(lengths.tail, seen - lengths.turn + OVERLAP)} />
        </g>
      </g>
    </svg>
  )
}
