import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'

import { Fold } from '../movement/Fold'
import styles from './FoldedSection.module.css'
import { useKept } from './panelMemory'

interface FoldedSectionProperties {
  /** Under this name it is remembered whether it was open. */
  name: string
  title: string
  /** What matters of it, in a few words, for those who leave it closed. */
  state: string
  children: ReactNode
}

/** A part of a page that few need: one row until somebody opens it. */
export function FoldedSection({ name, title, state, children }: FoldedSectionProperties) {
  const [isOpen, setIsOpen] = useKept(`fold ${name}`, false)
  return (
    <section className={styles.section} data-section>
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        <span>
          <strong>{title}</strong>
          <small>{state}</small>
        </span>
        <ChevronDown size={18} />
      </button>
      <Fold>{isOpen && <div className={styles.content}>{children}</div>}</Fold>
    </section>
  )
}
