import type { ReactNode } from 'react'

import { Fold } from '../movement/Fold'
import styles from './PanelSection.module.css'

interface PanelSectionProperties {
  title: string
  hint?: string
  children: ReactNode
}

export function PanelSection({ title, hint, children }: PanelSectionProperties) {
  return (
    <section className={styles.section} data-section>
      <h3>{title}</h3>
      {hint && <p>{hint}</p>}
      {children}
    </section>
  )
}

interface PanelRowProperties {
  label: string
  hint?: string
  children: ReactNode
}

/** A name on the left and what can be set on the right. */
export function PanelRow({ label, hint, children }: PanelRowProperties) {
  return (
    <div className={styles.row}>
      <span className={styles.label}>
        {label}
        <Fold>{hint && <small>{hint}</small>}</Fold>
      </span>
      {children}
    </div>
  )
}
