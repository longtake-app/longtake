import { X } from 'lucide-react'
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react'
import { useEffect, type ReactNode } from 'react'

import { useWords } from '../language/words'
import { fading } from '../movement/movement'
import styles from './Sheet.module.css'

interface SheetProperties {
  isOpen: boolean
  title: string
  onClose: () => void
  children: ReactNode
}

const FAR_ENOUGH = 110
const FAST_ENOUGH = 500
const spring = { type: 'spring', stiffness: 380, damping: 38 } as const

/** Comes up from below, and goes when it is pulled down, or when something beside it is touched. */
export function Sheet({ isOpen, title, onClose, children }: SheetProperties) {
  const { say } = useWords()
  const drag = useDragControls()
  useEffect(() => {
    if (!isOpen) return
    const close = (event: KeyboardEvent) => {
      const { key: pressed } = event
      if (pressed === 'Escape') onClose()
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [isOpen, onClose])

  function letGo(_event: unknown, { offset, velocity }: PanInfo) {
    if (offset.y > FAR_ENOUGH || velocity.y > FAST_ENOUGH) onClose()
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className={styles.place}>
          <motion.div className={styles.shade} onClick={onClose} {...fading} />
          <motion.section
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: '100%' }}
            animate={{ y: 0, transition: spring }}
            exit={{ y: '100%', transition: { duration: 0.24, ease: [0.5, 0, 0.9, 0.4] } }}
            drag="y"
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 1 }}
            onDragEnd={letGo}
          >
            <header onPointerDown={(event) => drag.start(event)}>
              <i aria-hidden="true" />
              <h2>{title}</h2>
              <button type="button" aria-label={say('panel.close')} onClick={onClose}>
                <X size={20} />
              </button>
            </header>
            <div className={styles.content}>{children}</div>
          </motion.section>
        </div>
      )}
    </AnimatePresence>
  )
}
