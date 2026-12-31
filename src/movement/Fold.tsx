import { AnimatePresence, motion, useReducedMotionConfig } from 'motion/react'
import type { ReactNode } from 'react'

import styles from './Fold.module.css'
import { folding, type FoldWay } from './movement'

interface FoldProperties {
  /** What is there or not: `{isOpen && <List />}`. */
  children: ReactNode
  way?: FoldWay
  gap?: number
}

/** Something in the middle of a page that comes and goes: what lies after it glides. */
export function Fold({ children, way = 'down', gap = 0 }: FoldProperties) {
  const isStill = useReducedMotionConfig() === true
  return (
    <AnimatePresence initial={false}>
      {Boolean(children) && (
        <motion.div className={styles.fold} data-way={way} {...folding(way, gap, isStill)}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

interface FoldingRowsProperties<Row> extends Omit<FoldProperties, 'children'> {
  rows: Row[]
  keyOf: (row: Row, position: number) => string | number
  children: (row: Row, position: number) => ReactNode
}

/** A list whose rows come and go one by one. */
export function FoldingRows<Row>(properties: FoldingRowsProperties<Row>) {
  const { rows, keyOf, children, way = 'down', gap = 0 } = properties
  const isStill = useReducedMotionConfig() === true
  return (
    <AnimatePresence initial={false}>
      {rows.map((row, position) => (
        <motion.div
          key={keyOf(row, position)}
          className={styles.fold}
          data-way={way}
          {...folding(way, gap, isStill)}
        >
          {children(row, position)}
        </motion.div>
      ))}
    </AnimatePresence>
  )
}
