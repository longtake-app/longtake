import { AnimatePresence, motion } from 'motion/react'

import styles from './Ambience.module.css'

const SLOWLY = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 1.4, ease: 'linear' },
} as const

/** The colours of the film, far out of focus, behind everything. */
export function Ambience({ picture }: { picture: string | null }) {
  return (
    <div className={styles.ambience} aria-hidden="true">
      <AnimatePresence initial={false}>
        {picture && <motion.img key={picture} src={picture} alt="" {...SLOWLY} />}
      </AnimatePresence>
    </div>
  )
}
