import { useEffect, useRef, useState } from 'react'

import interfaceConfiguration from '../../config/interface.json'

export type WorkPhase = 'resting' | 'working' | 'done'

const { shortestMilliseconds, doneMilliseconds } = interfaceConfiguration.work

/**
 * Work that is over in a blink would only flicker, so it is shown for a moment at least; and what
 * went well is said for a moment before the button is itself again.
 */
export function useWorkPhase(isWorking: boolean, hasFailed: boolean): WorkPhase {
  const [phase, setPhase] = useState<WorkPhase>('resting')
  const began = useRef<number | null>(null)
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = []
    const later = (next: WorkPhase, milliseconds: number) =>
      timers.push(setTimeout(() => setPhase(next), milliseconds))
    if (isWorking) {
      began.current ??= performance.now()
      later('working', 0)
    } else if (began.current !== null) {
      const left = Math.max(0, shortestMilliseconds - (performance.now() - began.current))
      began.current = null
      if (!hasFailed) later('done', left)
      later('resting', hasFailed ? left : left + doneMilliseconds)
    }
    return () => {
      // Work that begins again takes the place of what was still to be said.
      if (isWorking) timers.forEach(clearTimeout)
    }
  }, [isWorking, hasFailed])
  return isWorking ? 'working' : phase
}
