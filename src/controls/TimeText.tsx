import { useState } from 'react'

import { Tooltip } from '../components/Tooltip'
import { engineStore } from '../engine/engineStore'
import { useWords } from '../language/words'
import { formatTime } from '../text/formatTime'
import styles from './ControlDock.module.css'

/** A press turns the length into the time that is left, and back. */
export function TimeText() {
  const { say } = useWords()
  const [showsRemaining, setShowsRemaining] = useState(false)
  const position = engineStore.use((engine) => Math.floor(engine.position))
  const duration = engineStore.use((engine) => Math.floor(engine.duration))
  const length = showsRemaining ? `-${formatTime(duration - position)}` : formatTime(duration)
  return (
    <Tooltip text={say('control.remaining')}>
      <button
        type="button"
        className={styles.time}
        aria-label={say('control.remaining')}
        aria-pressed={showsRemaining}
        onClick={() => setShowsRemaining(!showsRemaining)}
      >
        {formatTime(position)} <span>/ {length}</span>
      </button>
    </Tooltip>
  )
}
