import { Volume1, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { useWords } from '../language/words'
import { order, press } from './handsetStore'
import { Strip } from './Strip'
import styles from './VolumeStrip.module.css'

const STEP = 0.05
const PAUSE_MILLISECONDS = 90

/** Says where the finger is now and then, and at the end in any case. */
function useVolumeOrders() {
  const waiting = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const wanted = useRef(0)
  useEffect(() => () => clearTimeout(waiting.current), [])
  return (volume: number) => {
    wanted.current = volume
    waiting.current ??= setTimeout(() => {
      waiting.current = undefined
      order({ kind: 'setVolume', volume: wanted.current })
    }, PAUSE_MILLISECONDS)
  }
}

export function VolumeStrip({ volume, isMuted }: { volume: number; isMuted: boolean }) {
  const { say } = useWords()
  const [aimed, setAimed] = useState<number | null>(null)
  const sayVolume = useVolumeOrders()
  const share = aimed ?? (isMuted ? 0 : volume / 100)
  const Icon = share === 0 ? VolumeX : share > 0.5 ? Volume2 : Volume1
  const choose = (next: number) => {
    setAimed(next)
    sayVolume(Math.round(next * 100))
  }
  return (
    <div className={styles.volume}>
      <button
        type="button"
        aria-label={say(isMuted ? 'control.unmute' : 'control.mute')}
        aria-pressed={isMuted}
        onClick={() => press({ kind: 'setMuted', isMuted: !isMuted })}
      >
        <Icon size={22} />
      </button>
      <Strip
        className={styles.strip}
        label={say('control.volume')}
        share={share}
        valueText={`${Math.round(share * 100)}%`}
        step={STEP}
        onMove={choose}
        onLeave={(next) => {
          setAimed(null)
          order({ kind: 'setVolume', volume: Math.round(next * 100) })
        }}
      >
        <span className={styles.level} style={{ transform: `scaleX(${share})` }} />
        <output>{Math.round(share * 100)}</output>
      </Strip>
    </div>
  )
}
