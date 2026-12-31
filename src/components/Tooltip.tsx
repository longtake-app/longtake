import type { ReactNode } from 'react'

import { shownKeys } from '../keyboard/keyNames'
import shortcuts from '../../config/shortcuts.json'
import styles from './Tooltip.module.css'

interface TooltipProperties {
  text: string
  /** The name of an action in `config/shortcuts.json`, whose key is shown beside the text. */
  action?: string
  side?: 'above' | 'below' | 'left'
  align?: 'center' | 'end'
  children: ReactNode
}

export function Tooltip(properties: TooltipProperties) {
  const { text, action, side = 'above', align = 'center', children } = properties
  const keys = shortcuts.find((shortcut) => shortcut.action === action)?.keys[0]
  return (
    <span className={styles.anchor} data-side={side} data-align={align}>
      {children}
      <span className={styles.bubble} aria-hidden="true">
        {text}
        {keys && shownKeys(keys).map((key) => <kbd key={key}>{key}</kbd>)}
      </span>
    </span>
  )
}
