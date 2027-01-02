import { ChevronsRight, Pause, Play, SkipBack, SkipForward, type LucideIcon } from 'lucide-react'

import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { Swap } from '../movement/Swap'
import type { SceneFilm } from '../phone/phoneTypes'
import { skipLabels } from '../player/skipLabels'
import { press } from './handsetStore'
import styles from './Transport.module.css'

interface StepProperties {
  seconds: number
  direction: 'back' | 'forward'
}

/** The arrow of the program with the number of seconds in it. */
function StepButton({ seconds, direction }: StepProperties) {
  const { say } = useWords()
  const isBack = direction === 'back'
  return (
    <button
      type="button"
      className={styles.step}
      data-direction={direction}
      aria-label={say(isBack ? 'control.skipBack' : 'control.skipForward', { seconds })}
      onClick={() => press({ kind: 'seekBy', seconds: isBack ? -seconds : seconds })}
    >
      <svg viewBox="0 0 28 28" width="36" height="36" aria-hidden="true">
        <g>
          <path d="M6.6 8.4A10 10 0 1 1 4 15" />
          <path d="M6.2 3.6v5.2h5.2" />
        </g>
        <text x="14" y="18.2">
          {seconds}
        </text>
      </svg>
    </button>
  )
}

interface FilmButtonProperties {
  icon: LucideIcon
  label: string
  isDisabled: boolean
  onPress: () => void
}

function FilmButton({ icon: Icon, label, isDisabled, onPress }: FilmButtonProperties) {
  return (
    <button
      type="button"
      className={styles.film}
      aria-label={label}
      disabled={isDisabled}
      onClick={onPress}
    >
      <Icon size={26} fill="currentColor" />
    </button>
  )
}

export function Transport({ film, skipSeconds }: { film: SceneFilm; skipSeconds: number }) {
  const { say } = useWords()
  const { isPaused, isWaiting, hasPrevious, hasNext, skippable } = film
  const Icon = isPaused ? Play : Pause
  return (
    <div className={styles.transport}>
      <Fold>
        {skippable && (
          <div className={styles.skipRow}>
            <button type="button" className={styles.skip} onClick={() => press({ kind: 'skip' })}>
              {say(skipLabels[skippable])}
              <ChevronsRight size={19} />
            </button>
          </div>
        )}
      </Fold>
      <div className={styles.row}>
        <FilmButton
          icon={SkipBack}
          label={say('control.previousFilm')}
          isDisabled={!hasPrevious}
          onPress={() => press({ kind: 'previousFilm' })}
        />
        <StepButton seconds={skipSeconds} direction="back" />
        <button
          type="button"
          className={styles.play}
          data-waiting={isWaiting}
          aria-label={say(isPaused ? 'control.play' : 'control.pause')}
          onClick={() => press({ kind: 'togglePlaying' })}
        >
          <Swap name={isPaused ? 'play' : 'pause'}>
            <Icon size={34} fill="currentColor" strokeWidth={1.5} />
          </Swap>
        </button>
        <StepButton seconds={skipSeconds} direction="forward" />
        <FilmButton
          icon={SkipForward}
          label={say('control.nextFilm')}
          isDisabled={!hasNext}
          onPress={() => press({ kind: 'nextFilm' })}
        />
      </div>
    </div>
  )
}
