import { Check, Minus, Plus } from 'lucide-react'

import { page as phoneConfiguration } from '../../config/phone.json'
import { useWords } from '../language/words'
import type { SceneChoice, SceneFilm } from '../phone/phoneTypes'
import { limit, rounded } from '../text/numbers'
import { press } from './handsetStore'
import styles from './TracksSheet.module.css'

const { delayStep, sizeStep, sizeLimits } = phoneConfiguration
const [smallest = 1, largest = 200] = sizeLimits

export function TracksSheet({ film }: { film: SceneFilm }) {
  const { say } = useWords()
  const { sounds, subtitles, subtitleDelay, subtitleSize } = film
  const isOff = !subtitles.some((each) => each.isChosen)
  return (
    <>
      <section className={styles.part}>
        <h3>{say('tracks.subtitles')}</h3>
        {subtitles.length === 0 && <p className={styles.none}>{say('tracks.none')}</p>}
        {subtitles.length > 0 && (
          <ChoiceRow
            name={say('tracks.off')}
            isChosen={isOff}
            onPress={() => press({ kind: 'chooseSubtitles', track: null })}
          />
        )}
        {subtitles.map((each) => (
          <ChoiceRow
            key={each.track}
            {...each}
            onPress={() => press({ kind: 'chooseSubtitles', track: each.track })}
          />
        ))}
        {!isOff && (
          <div className={styles.steppers}>
            <StepRow
              label={say('tracks.delay')}
              value={say('settings.seconds', { seconds: rounded(subtitleDelay) })}
              onStep={(way) => {
                const seconds = rounded(subtitleDelay + way * delayStep)
                press({ kind: 'setSubtitleDelay', seconds })
              }}
            />
            {subtitleSize !== null && (
              <StepRow
                label={say('style.size')}
                value={String(Math.round(subtitleSize))}
                onStep={(way) => {
                  const size = limit(subtitleSize + way * sizeStep, smallest, largest)
                  press({ kind: 'setSubtitleSize', size })
                }}
              />
            )}
          </div>
        )}
      </section>
      <section className={styles.part}>
        <h3>{say('tracks.sound')}</h3>
        {sounds.length === 0 && <p className={styles.none}>{say('tracks.none')}</p>}
        {sounds.map((each) => (
          <ChoiceRow
            key={each.track}
            {...each}
            onPress={() => press({ kind: 'chooseSound', track: each.track })}
          />
        ))}
      </section>
    </>
  )
}

interface ChoiceRowProperties extends Pick<SceneChoice, 'name' | 'isChosen'> {
  details?: string
  onPress: () => void
}

function ChoiceRow({ name, details, isChosen, onPress }: ChoiceRowProperties) {
  return (
    <button type="button" className={styles.choice} aria-pressed={isChosen} onClick={onPress}>
      <span>
        <strong>{name}</strong>
        {details && <small>{details}</small>}
      </span>
      <Check size={20} strokeWidth={2.4} />
    </button>
  )
}

interface StepRowProperties {
  label: string
  value: string
  onStep: (way: 1 | -1) => void
}

function StepRow({ label, value, onStep }: StepRowProperties) {
  return (
    <div className={styles.stepper}>
      <span>{label}</span>
      <button type="button" aria-label={`${label} −`} onClick={() => onStep(-1)}>
        <Minus size={18} />
      </button>
      <output>{value}</output>
      <button type="button" aria-label={`${label} +`} onClick={() => onStep(1)}>
        <Plus size={18} />
      </button>
    </div>
  )
}
