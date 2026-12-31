import { useEffect, useRef, useState } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { joinNames } from '../components/joinNames'
import { Tooltip } from '../components/Tooltip'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { useWords } from '../language/words'
import styles from './ControlDock.module.css'

/** Shows the speed itself instead of a sign for it, and opens the list of speeds. */
export function SpeedControl() {
  const { say } = useWords()
  const [isOpen, setIsOpen] = useState(false)
  const place = useRef<HTMLDivElement>(null)
  const speed = engineStore.use((engine) => engine.speed)

  useEffect(() => {
    if (!isOpen) return
    const isOutside = ({ target }: Event) => !place.current?.contains(target as Node)
    const closeOutside = (event: Event) => isOutside(event) && setIsOpen(false)
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [isOpen])

  function choose(next: number) {
    void playback.setSpeed(next)
    setIsOpen(false)
  }

  return (
    <div ref={place} className={styles.speed}>
      <Tooltip text={say('control.speed')}>
        <button
          type="button"
          className={joinNames(styles.speedButton, speed !== 1 && styles.speedChanged)}
          aria-label={say('control.speed')}
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        >
          {speed}×
        </button>
      </Tooltip>
      <div className={styles.speedList} data-open={isOpen} inert={!isOpen}>
        {interfaceConfiguration.speeds.map((each) => (
          <button
            key={each}
            type="button"
            aria-pressed={each === speed}
            onClick={() => choose(each)}
          >
            {each}×
          </button>
        ))}
      </div>
    </div>
  )
}
