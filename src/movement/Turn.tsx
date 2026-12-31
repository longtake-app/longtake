import { AnimatePresence, motion } from 'motion/react'
import { useState, type ReactNode } from 'react'

import { turning } from './movement'
import styles from './Turn.module.css'

interface TurnProperties<Page extends string> {
  page: Page
  /** All of them in the order of their tabs. */
  pages: readonly Page[]
  children: ReactNode
}

const isMirrored = () => document.documentElement.dataset.direction === 'rtl'

/** One page of several in one place. It fills what is left of the column it stands in. */
export function Turn<Page extends string>({ page, pages, children }: TurnProperties<Page>) {
  const place = pages.indexOf(page)
  const [turned, setTurned] = useState({ place, direction: 0 })
  if (turned.place !== place) setTurned({ place, direction: Math.sign(place - turned.place) })
  const direction = turned.direction * (isMirrored() ? -1 : 1)
  return (
    <div className={styles.place}>
      <AnimatePresence initial={false} custom={direction}>
        <motion.div
          key={page}
          className={styles.page}
          custom={direction}
          variants={turning}
          initial="before"
          animate="here"
          exit="after"
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
