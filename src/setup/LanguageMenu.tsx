import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Flag } from '../components/Flag'
import { regionOf } from '../engine/trackFacts'
import { Tick } from '../movement/Tick'
import styles from './LanguageMenu.module.css'
import { setupStore } from './setupStore'
import { setupLanguages } from './setupWords'

const TICK_SIZE = 15

export function LanguageMenu({ label }: { label: string }) {
  const chosen = setupStore.use((state) => state.language)
  const [isOpen, setIsOpen] = useState(false)
  const place = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!isOpen) return
    const leave = ({ target }: Event) => {
      if (!(target instanceof Node && place.current?.contains(target))) setIsOpen(false)
    }
    const press = ({ key: pressed }: KeyboardEvent) => {
      if (pressed === 'Escape') setIsOpen(false)
    }
    window.addEventListener('pointerdown', leave, true)
    window.addEventListener('keydown', press)
    return () => {
      window.removeEventListener('pointerdown', leave, true)
      window.removeEventListener('keydown', press)
    }
  }, [isOpen])

  function choose(language: string) {
    setIsOpen(false)
    setupStore.change({ language, isLanguageChosen: true })
  }

  return (
    <div ref={place} className={styles.language} data-open={isOpen}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Flag region={regionOf(chosen)} code={chosen} />
        <span lang={chosen}>{setupLanguages.find(({ code }) => code === chosen)?.name}</span>
        <ChevronDown size={15} />
      </button>
      <div className={styles.list} role="listbox" aria-label={label} inert={!isOpen}>
        {setupLanguages.map(({ code, name }) => (
          <button
            key={code}
            type="button"
            role="option"
            lang={code}
            aria-selected={code === chosen}
            onClick={() => choose(code)}
          >
            <Flag region={regionOf(code)} code={code} />
            <span>{name}</span>
            <Tick isShown={code === chosen} size={TICK_SIZE} />
          </button>
        ))}
      </div>
    </div>
  )
}
