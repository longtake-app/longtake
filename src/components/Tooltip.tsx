import type { ReactNode } from 'react'

import { describe, type Description } from './describe'
import styles from './Tooltip.module.css'

interface TooltipProperties extends Description {
  children: ReactNode
}

/** Explains what it is put around. `TooltipLayer` draws the words. */
export function Tooltip({ children, ...description }: TooltipProperties) {
  return (
    <span className={styles.anchor} {...describe(description)}>
      {children}
    </span>
  )
}
