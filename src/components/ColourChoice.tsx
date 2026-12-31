import { useState } from 'react'

import { Tick } from '../movement/Tick'
import styles from './ColourChoice.module.css'

interface ColourChoiceProperties {
  label: string
  colours: string[]
  chosen: string
  onChoose: (colour: string) => void
}

const WHOLE_COLOUR = /^#[0-9a-f]{6}$/i

/** A few that work well, and a field for any other. */
export function ColourChoice({ label, colours, chosen, onChoose }: ColourChoiceProperties) {
  return (
    <div className={styles.row}>
      <div className={styles.colours} role="radiogroup" aria-label={label}>
        {colours.map((colour) => (
          <button
            key={colour}
            type="button"
            role="radio"
            aria-label={colour}
            aria-checked={colour === chosen}
            style={{ background: colour }}
            onClick={() => onChoose(colour)}
          >
            <Tick isShown={colour === chosen} size={14} weight={3} />
          </button>
        ))}
      </div>
      <ColourField key={chosen} label={label} chosen={chosen} onChoose={onChoose} />
    </div>
  )
}

function ColourField({ label, chosen, onChoose }: Omit<ColourChoiceProperties, 'colours'>) {
  const [text, setText] = useState(chosen)
  function write(value: string) {
    setText(value)
    const whole = value.startsWith('#') ? value : `#${value}`
    if (WHOLE_COLOUR.test(whole)) onChoose(whole.toLowerCase())
  }
  return (
    <input
      type="text"
      className={styles.field}
      aria-label={label}
      spellCheck={false}
      maxLength={7}
      value={text}
      onChange={(event) => write(event.target.value)}
    />
  )
}
