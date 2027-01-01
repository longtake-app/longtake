import type { ReactNode } from 'react'

import styles from './SettingsPanel.module.css'

interface BlockProperties {
  label: string
  hint?: string
  children: ReactNode
}

/** A setting whose choices take a row of their own. */
export function Block({ label, hint, children }: BlockProperties) {
  return (
    <div className={styles.block}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </div>
  )
}
