import { Check } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'

import styles from './Tick.module.css'

const HIDDEN = { opacity: 0, scale: 0.4 }
const arrival = { type: 'spring', stiffness: 520, damping: 26 } as const

interface TickProperties {
  isShown: boolean
  size: number
  weight?: number
}

/** The sign of what is chosen. It springs up where the choice falls. */
export function Tick({ isShown, size, weight = 2.6 }: TickProperties) {
  return (
    <AnimatePresence initial={false}>
      {isShown && (
        <motion.span
          className={styles.tick}
          initial={HIDDEN}
          animate={{ opacity: 1, scale: 1, transition: arrival }}
          exit={{ ...HIDDEN, transition: { duration: 0.12 } }}
        >
          <Check size={size} strokeWidth={weight} />
        </motion.span>
      )}
    </AnimatePresence>
  )
}
