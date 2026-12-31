import { motion } from 'motion/react'
import { useId, useRef } from 'react'

import styles from './Choice.module.css'
import { useFittingRow } from './useFittingRow'

export interface ChoiceOption<Value> {
  value: Value
  text: string
}

interface ChoiceProperties<Value> {
  label: string
  options: ChoiceOption<Value>[]
  chosen: Value
  onChoose: (value: Value) => void
}

/** A few options side by side, one of them lit. The light glides to the one that is chosen. */
export function Choice<Value extends string | number>(properties: ChoiceProperties<Value>) {
  const { label, options, chosen, onChoose } = properties
  const light = useId()
  const row = useRef<HTMLDivElement>(null)
  const shape = useFittingRow(row, options.map(({ text }) => text).join())
  return (
    <div ref={row} className={styles.row} data-shape={shape} role="radiogroup" aria-label={label}>
      {options.map(({ value, text }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={value === chosen}
          className={styles.option}
          onClick={() => onChoose(value)}
        >
          {value === chosen && (
            <motion.span
              layoutId={light}
              className={styles.light}
              transition={{ type: 'spring', stiffness: 480, damping: 38 }}
            />
          )}
          <span className={styles.text}>{text}</span>
        </button>
      ))}
    </div>
  )
}
