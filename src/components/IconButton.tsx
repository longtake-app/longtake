import type { LucideIcon } from 'lucide-react'

import { Swap } from '../movement/Swap'
import styles from './IconButton.module.css'
import { joinNames } from './joinNames'
import { Tooltip } from './Tooltip'

interface IconButtonProperties {
  icon: LucideIcon
  label: string
  onPress: () => void
  action?: string
  size?: 'usual' | 'large' | 'small'
  isOn?: boolean
  isFilled?: boolean
  isDisabled?: boolean
  side?: 'above' | 'below' | 'left'
}

const ICON_SIZES = { small: 17, usual: 20, large: 24 }

export function IconButton(properties: IconButtonProperties) {
  const { icon: Icon, label, onPress, action, size = 'usual', isOn, isFilled, side } = properties
  return (
    <Tooltip text={label} action={action} side={side}>
      <button
        type="button"
        className={joinNames(styles.button, styles[size], isOn && styles.on)}
        aria-label={label}
        aria-pressed={isOn}
        disabled={properties.isDisabled}
        onClick={onPress}
      >
        <Swap name={Icon.displayName ?? label}>
          <Icon size={ICON_SIZES[size]} strokeWidth={2} fill={isFilled ? 'currentColor' : 'none'} />
        </Swap>
      </button>
    </Tooltip>
  )
}
