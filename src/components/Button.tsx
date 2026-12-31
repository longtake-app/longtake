import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import styles from './Button.module.css'
import { joinNames } from './joinNames'

interface ButtonProperties {
  children: ReactNode
  onPress: () => void
  icon?: LucideIcon
  look?: 'main' | 'usual' | 'quiet' | 'danger'
  isDisabled?: boolean
}

export function Button(properties: ButtonProperties) {
  const { children, onPress, icon: Icon, look = 'usual', isDisabled } = properties
  return (
    <button
      type="button"
      className={joinNames(styles.button, styles[look])}
      disabled={isDisabled}
      onClick={onPress}
    >
      {Icon && <Icon size={18} strokeWidth={2} />}
      {children}
    </button>
  )
}
