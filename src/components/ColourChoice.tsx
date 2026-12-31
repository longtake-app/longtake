import { useState, type CSSProperties } from 'react'

import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { Tick } from '../movement/Tick'
import styles from './ColourChoice.module.css'
import { ColourPicker } from './ColourPicker'
import { describe } from './describe'

interface ColourChoiceProperties {
  label: string
  colours: string[]
  chosen: string
  onChoose: (colour: string) => void
}

const WHOLE_COLOUR = /^#[0-9a-f]{6}$/i

/** A few that work well, and for any other a field of shades and one for its code. */
export function ColourChoice({ label, colours, chosen, onChoose }: ColourChoiceProperties) {
  const { say } = useWords()
  const [isOpen, setIsOpen] = useState(false)
  const isOwn = !colours.includes(chosen)
  return (
    <div className={styles.choice}>
      <span>{label}</span>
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
          <button
            type="button"
            className={styles.wheel}
            aria-label={say('colour.custom')}
            aria-expanded={isOpen}
            data-own={isOwn}
            style={{ '--own': chosen } as CSSProperties}
            onClick={() => setIsOpen(!isOpen)}
            {...describe({ text: say('colour.custom') })}
          />
        </div>
        <ColourField key={chosen} label={label} chosen={chosen} onChoose={onChoose} />
      </div>
      <Fold>{isOpen && <ColourPicker colour={chosen} onPick={onChoose} />}</Fold>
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
