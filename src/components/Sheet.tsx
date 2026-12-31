import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

import { useWords } from '../language/words'
import { IconButton } from './IconButton'
import styles from './Sheet.module.css'

interface Properties {
  title: string
  isShown: boolean
  /** For text of 80 letters in a line, which would leave half of a wide page empty. */
  isNarrow?: boolean
  onClose: () => void
  children: ReactNode
}

/** A page to read above everything else. */
export function Sheet({ title, isShown, isNarrow, onClose, children }: Properties) {
  const { say } = useWords()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (isShown) dialog.current?.showModal()
    else dialog.current?.close()
  }, [isShown])
  return (
    <dialog ref={dialog} className={styles.sheet} data-narrow={isNarrow} onClose={onClose}>
      <header>
        <h2>{title}</h2>
        <IconButton
          icon={X}
          size="small"
          side="left"
          label={say('panel.close')}
          onPress={onClose}
        />
      </header>
      <div className={styles.content}>{children}</div>
    </dialog>
  )
}
