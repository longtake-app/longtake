import { AnimatePresence, motion } from 'motion/react'

import { FileKind, FilmCover } from '../components/FilmCover'
import { engineStore } from '../engine/engineStore'
import { fading } from '../movement/movement'
import { plainTitle } from '../text/fileNames'
import styles from './SoundCover.module.css'

/** Music without a cover of its own has nothing to look at, so ours stands there. */
export function SoundCover() {
  const hasPicture = engineStore.use((engine) =>
    engine.tracks.some((track) => track.type === 'video'),
  )
  const isKnown = engineStore.use((engine) => engine.tracks.length > 0)
  const file = engineStore.use((engine) => engine.file)
  const title = engineStore.use((engine) => engine.title)
  const isWanted = !hasPicture && isKnown && file
  return (
    <AnimatePresence>
      {isWanted && (
        <motion.div className={styles.place} {...fading}>
          <div className={styles.cover}>
            <FilmCover />
            <span className={styles.kind}>
              <FileKind file={file} />
            </span>
          </div>
          <strong>{plainTitle(title)}</strong>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
