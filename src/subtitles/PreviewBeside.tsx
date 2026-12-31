import { AnimatePresence, motion, useIsPresent } from 'motion/react'
import { useEffect } from 'react'

import { settingsStore } from '../settings/settingsStore'
import { createStore } from '../state/createStore'
import { viewStore } from '../window/viewStore'
import styles from './SubtitlePreview.module.css'
import { SubtitlePreview } from './SubtitlePreview'
import { styleOf, styleStore } from './subtitleStyleStore'

const previewStore = createStore({ isWanted: false })

/** For as long as the page that calls this is there. */
export function usePreviewBeside(): void {
  const isPresent = useIsPresent()
  useEffect(() => {
    previewStore.change({ isWanted: isPresent })
    return () => previewStore.change({ isWanted: false })
  }, [isPresent])
}

const arrival = { type: 'spring', stiffness: 260, damping: 28, mass: 0.9 } as const
const departure = { duration: 0.24, ease: [0.5, 0, 0.9, 0.4] } as const
const HIDDEN = { x: '108%', opacity: 0, scale: 0.9 }

/** It comes out from behind the panel and stands beside it, so that it covers no setting. */
export function PreviewBeside() {
  const isWanted = previewStore.use((store) => store.isWanted)
  const isPanelOpen = viewStore.use((view) => view.panel !== null)
  const first = styleStore.use((store) => store.first)
  const chosen = settingsStore.use((settings) => settings.subtitleStyle)
  return (
    <AnimatePresence>
      {isWanted && isPanelOpen && first && (
        <motion.div
          className={styles.beside}
          initial={HIDDEN}
          animate={{ x: 0, opacity: 1, scale: 1, transition: arrival }}
          exit={{ ...HIDDEN, transition: departure }}
        >
          <SubtitlePreview style={styleOf(first, chosen)} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
