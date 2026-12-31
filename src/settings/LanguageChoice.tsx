import { ChevronDown } from 'lucide-react'
import { useState } from 'react'

import { Flag } from '../components/Flag'
import { regionOf } from '../engine/trackFacts'
import { allLanguages, currentLanguage, loadLanguage, useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { Tick } from '../movement/Tick'
import styles from './LanguageChoice.module.css'
import { changeSettings, settingsStore } from './settingsStore'

const AUTOMATIC = 'automatic'

async function choose(language: string) {
  // Read first, so that the page changes from one language to the other in one step.
  await loadLanguage(language === AUTOMATIC ? currentLanguage(AUTOMATIC) : language)
  await changeSettings({ language })
}

/** Every language under its own name: whoever looks for theirs may not read the present one. */
export function LanguageChoice() {
  const { say } = useWords()
  const [isOpen, setIsOpen] = useState(false)
  const chosen = settingsStore.use((settings) => settings.language)
  const names: [string, string][] = [
    [AUTOMATIC, say('settings.language.automatic')],
    ...Object.entries(allLanguages).map(([code, { name }]): [string, string] => [code, name]),
  ]
  const chosenName = names.find(([code]) => code === chosen)?.[1]
  return (
    <div className={styles.choice}>
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        <strong>{chosenName}</strong>
        <ChevronDown size={17} />
      </button>
      <Fold>
        {isOpen && (
          <div className={styles.list} role="radiogroup" aria-label={say('settings.language')}>
            {names.map(([code, name]) => (
              <button
                key={code}
                type="button"
                role="radio"
                lang={code === AUTOMATIC ? undefined : code}
                aria-checked={code === chosen}
                onClick={() => void choose(code)}
              >
                {code === AUTOMATIC ? <span /> : <Flag region={regionOf(code)} code={code} />}
                <span>{name}</span>
                <Tick isShown={code === chosen} size={16} />
              </button>
            ))}
          </div>
        )}
      </Fold>
    </div>
  )
}
