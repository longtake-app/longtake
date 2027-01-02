import { useWords } from '../language/words'
import type { SceneFilm } from '../phone/phoneTypes'
import { formatTime } from '../text/formatTime'
import { press } from './handsetStore'
import styles from './SeekStrip.module.css'
import { Strip } from './Strip'

const STEP_SECONDS = 10

interface SeekStripProperties {
  film: SceneFilm
  position: number
  /** Where the finger is, and null once it has let go. */
  onAim: (seconds: number | null) => void
}

export function SeekStrip({ film, position, onAim }: SeekStripProperties) {
  const { say } = useWords()
  const { duration } = film
  // A live one has no end to go to.
  if (duration <= 0)
    return (
      <div className={styles.seek}>
        <p>
          <span>{formatTime(position)}</span>
        </p>
      </div>
    )
  const share = position / duration
  return (
    <div className={styles.seek}>
      <Strip
        className={styles.strip}
        label={say('control.position')}
        share={share}
        valueText={formatTime(position)}
        step={STEP_SECONDS / duration}
        onMove={(aimed) => onAim(aimed * duration)}
        onLeave={(aimed) => {
          onAim(null)
          press({ kind: 'seekTo', seconds: aimed * duration })
        }}
      >
        <span className={styles.track}>
          <span style={{ transform: `scaleX(${share})` }} />
        </span>
        <span className={styles.thumb} style={{ left: `${share * 100}%` }} />
      </Strip>
      <p>
        <span>{formatTime(position)}</span>
        <span>−{formatTime(duration - position)}</span>
      </p>
    </div>
  )
}
