import { motion } from 'motion/react'
import { useId } from 'react'

import { useWords } from '../language/words'
import { choiceGlide } from '../movement/movement'
import type { ExtensionKind } from './extensionTypes'
import styles from './KindFilter.module.css'

const kinds = ['all', 'panel', 'effect', 'script'] as const
export type ShownKind = 'all' | ExtensionKind

interface KindFilterProperties {
  chosen: ShownKind
  onChoose: (kind: ShownKind) => void
}

/** Which of the kinds are shown, with a light that glides to the chosen one. */
export function KindFilter({ chosen, onChoose }: KindFilterProperties) {
  const { say } = useWords()
  const light = useId()
  return (
    <div className={styles.filters} role="radiogroup" aria-label={say('extensions.filter')}>
      {kinds.map((kind) => (
        <button
          key={kind}
          type="button"
          role="radio"
          aria-checked={kind === chosen}
          onClick={() => onChoose(kind)}
        >
          {kind === chosen && (
            <motion.span layoutId={light} className={styles.light} transition={choiceGlide} />
          )}
          <span>{say(`extensions.${kind}`)}</span>
        </button>
      ))}
    </div>
  )
}
