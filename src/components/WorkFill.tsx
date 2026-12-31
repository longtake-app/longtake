import type { CSSProperties, ReactNode } from 'react'

import styles from './WorkFill.module.css'

interface WorkFillProperties {
  /** Between 0 and 1. Null while nobody can say: then light passes over the button instead. */
  share: number | null
  isDone: boolean
  /** The words of the button once more, in the colour that can be read on the fill. */
  children: ReactNode
}

/** The colour of the program flows into a button as far as its work has come. */
export function WorkFill({ share, isDone, children }: WorkFillProperties) {
  const isKnown = isDone || share !== null
  const shown = isDone ? 1 : (share ?? 0)
  return (
    <span
      className={styles.track}
      data-done={isDone}
      role={isDone ? undefined : 'progressbar'}
      aria-valuenow={share === null ? undefined : Math.round(share * 100)}
      style={{ '--left': `${(1 - shown) * 100}%` } as CSSProperties}
    >
      {isKnown ? (
        <span className={styles.fill} aria-hidden="true">
          {children}
        </span>
      ) : (
        <span className={styles.light} />
      )}
    </span>
  )
}
