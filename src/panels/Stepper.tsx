import { Minus, Plus } from 'lucide-react'

import { limit, rounded } from '../text/numbers'
import { PanelRow } from './PanelSection'
import styles from './Stepper.module.css'

interface StepperProperties {
  label: string
  value: number
  step: number
  usual: number
  lowest?: number
  highest?: number
  show: (value: number) => string
  onChange: (value: number) => void
}

/** Two buttons and the value between them, which sets everything back when it is pressed. */
export function Stepper(properties: StepperProperties) {
  const { label, value, step, usual, show, onChange } = properties
  const { lowest = -Infinity, highest = Infinity } = properties
  const change = (direction: number) =>
    onChange(limit(rounded(value + direction * step), lowest, highest))
  return (
    <PanelRow label={label}>
      <div className={styles.stepper}>
        <button type="button" aria-label={`${label} −`} onClick={() => change(-1)}>
          <Minus size={16} />
        </button>
        <button
          type="button"
          className={styles.value}
          data-changed={rounded(value) !== usual}
          onClick={() => onChange(usual)}
        >
          {show(rounded(value))}
        </button>
        <button type="button" aria-label={`${label} +`} onClick={() => change(1)}>
          <Plus size={16} />
        </button>
      </div>
    </PanelRow>
  )
}
