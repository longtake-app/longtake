import { ChevronDown, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { shell } from '../bridge/shell'
import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { Tick } from '../movement/Tick'
import styles from './FontChoice.module.css'

interface Font {
  name: string
  canWrite: boolean
}

interface FontChoiceProperties {
  chosen: string
  onChoose: (font: string) => void
}

/** Every font of this PC in its own letters. Those that lack letters of the language come last. */
export function FontChoice({ chosen, onChoose }: FontChoiceProperties) {
  const { say } = useWords()
  const [isOpen, setIsOpen] = useState(false)
  return (
    <div className={styles.choice}>
      <button
        type="button"
        className={styles.chosen}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span>{say('style.font')}</span>
        <strong style={{ fontFamily: `'${chosen}'` }}>{chosen}</strong>
        <ChevronDown size={17} />
      </button>
      <Fold>{isOpen && <FontList chosen={chosen} onChoose={onChoose} />}</Fold>
    </div>
  )
}

function FontList({ chosen, onChoose }: FontChoiceProperties) {
  const { say } = useWords()
  const sample = say('style.sample')
  const [fonts, setFonts] = useState<Font[]>([])
  const [wanted, setWanted] = useState('')
  useEffect(() => {
    void shell()
      .invoke<Font[]>('fonts_list', { sample })
      .then(setFonts, () => undefined)
  }, [sample])
  const shown = useMemo(() => {
    const text = wanted.trim().toLowerCase()
    const found = fonts.filter(({ name }) => name.toLowerCase().includes(text))
    return found.toSorted((one, other) => Number(other.canWrite) - Number(one.canWrite))
  }, [fonts, wanted])
  return (
    <div className={styles.open}>
      <label className={styles.search}>
        <Search size={16} />
        <input
          type="text"
          spellCheck={false}
          value={wanted}
          aria-label={say('style.searchFont')}
          placeholder={say('style.searchFont')}
          onChange={(event) => setWanted(event.target.value)}
        />
      </label>
      <div className={styles.list} role="radiogroup" aria-label={say('style.font')}>
        {shown.map(({ name, canWrite }) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={name === chosen}
            data-lacks={!canWrite}
            onClick={() => onChoose(name)}
          >
            <span style={{ fontFamily: `'${name}'` }}>{name}</span>
            {!canWrite && <small>{say('style.lacksLetters')}</small>}
            <Tick isShown={name === chosen} size={16} />
          </button>
        ))}
      </div>
    </div>
  )
}
