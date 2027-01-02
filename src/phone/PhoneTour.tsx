import { useReducedMotionConfig } from 'motion/react'
import { useEffect, useState } from 'react'

import { page as phoneConfiguration } from '../../config/phone.json'
import { useWords, type WordName } from '../language/words'
import styles from './PhoneTour.module.css'
import { TourScene } from './TourScene'

const steps: WordName[] = ['phone.stepScan', 'phone.stepOpen', 'phone.stepControl']

/** Goes on by itself until somebody chooses a step, and not at all where nothing should move. */
function useSteps() {
  const [step, setStep] = useState(0)
  const [isChosen, setIsChosen] = useState(false)
  const isStill = useReducedMotionConfig() === true
  useEffect(() => {
    if (isChosen || isStill) return
    const next = () => setStep((step + 1) % steps.length)
    const timer = setTimeout(next, phoneConfiguration.stepMilliseconds)
    return () => clearTimeout(timer)
  }, [step, isChosen, isStill])
  const choose = (chosen: number) => {
    setIsChosen(true)
    setStep(chosen)
  }
  return { step, choose }
}

/** The whole way in a small picture, before anybody takes out a phone. */
export function PhoneTour() {
  const { say } = useWords()
  const { step, choose } = useSteps()
  return (
    <div className={styles.tour}>
      <h4>{say('phone.how')}</h4>
      <TourScene step={step} />
      <ol>
        {steps.map((name, place) => (
          <li key={name}>
            <button type="button" aria-pressed={place === step} onClick={() => choose(place)}>
              <span>{place + 1}</span>
              {say(name)}
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
