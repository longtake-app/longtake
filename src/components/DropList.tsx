import { ChevronDown } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { Fold } from '../movement/Fold'
import { Tick } from '../movement/Tick'
import styles from './DropList.module.css'

export interface DropListOption {
  value: string
  text: string
  /** The language of the text, where that is not the one of the page. */
  language?: string
  sign?: ReactNode
}

interface DropListProperties {
  label: string
  options: DropListOption[]
  chosen: string
  onChoose: (value: string) => void
}

/** One of many: closed it says which one, open it shows them all in its own place. */
export function DropList({ label, options, chosen, onChoose }: DropListProperties) {
  const [isOpen, setIsOpen] = useState(false)
  const text = options.find(({ value }) => value === chosen)?.text
  return (
    <div className={styles.choice}>
      <button
        type="button"
        aria-label={`${label}: ${text}`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <strong>{text}</strong>
        <ChevronDown size={17} />
      </button>
      <Fold>
        {isOpen && (
          <div className={styles.list} role="radiogroup" aria-label={label}>
            {options.map(({ value, text: name, language, sign }) => (
              <button
                key={value}
                type="button"
                role="radio"
                lang={language}
                aria-checked={value === chosen}
                onClick={() => onChoose(value)}
              >
                {sign ?? <span />}
                <span>{name}</span>
                <Tick isShown={value === chosen} size={16} />
              </button>
            ))}
          </div>
        )}
      </Fold>
    </div>
  )
}
