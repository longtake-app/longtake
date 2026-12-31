import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'

import styles from './Swap.module.css'

const HIDDEN = { opacity: 0, scale: 0.4 }
const arrival = { type: 'spring', stiffness: 520, damping: 30 } as const

interface SwapProperties {
  /** Another name is another sign, and only then does anything move. */
  name: string
  children: ReactNode
}

/** One sign in the place of another: the old one shrinks away while the new one grows. */
export function Swap({ name, children }: SwapProperties) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={name}
        className={styles.sign}
        initial={HIDDEN}
        animate={{ opacity: 1, scale: 1, transition: arrival }}
        exit={{ ...HIDDEN, transition: { duration: 0.12 } }}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  )
}
