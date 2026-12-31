import { ChevronsRight } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'

import { sectionAt, sectionsOf, type ChapterKind, type Section } from '../engine/chapters'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { tell } from '../feedback/feedbackStore'
import { say as sayNow, useWords, type WordName } from '../language/words'
import { settingsStore } from '../settings/settingsStore'
import { useNextFilm } from './nextFilm'
import styles from './Offers.module.css'

const labels: Record<ChapterKind, WordName> = {
  introduction: 'control.skipIntroduction',
  ending: 'control.skipEnding',
  recap: 'control.skipRecap',
  preview: 'control.skipPreview',
}

/** Shorter than this is no intro, and one that is nearly over needs no button. */
const SHORTEST_SECONDS = 10
const NEARLY_OVER_SECONDS = 3

function useSkippable(): Section | null {
  const chapters = engineStore.use((engine) => engine.chapters)
  const duration = engineStore.use((engine) => engine.duration)
  const position = engineStore.use((engine) => Math.floor(engine.position))
  const hasNext = useNextFilm() !== null
  const section = sectionAt(sectionsOf(chapters, duration), position)
  if (!section?.kind || section.end - section.start < SHORTEST_SECONDS) return null
  // To the end of the film and on to the next one: the card beside it already does that.
  if (hasNext && section.end >= Math.floor(duration)) return null
  return section.end - position > NEARLY_OVER_SECONDS ? section : null
}

export function SkipOffer() {
  const { say } = useWords()
  const section = useSkippable()
  const choice = settingsStore.use((settings) => settings.introduction)
  const end = section?.end

  useEffect(() => {
    if (choice !== 'automatic' || end === undefined) return
    void playback.seekTo(end)
    tell(sayNow('feedback.skipped'), { icon: ChevronsRight })
  }, [choice, end])

  return (
    <AnimatePresence>
      {choice === 'button' && section?.kind && (
        <motion.button
          key={section.start}
          type="button"
          className={styles.skip}
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 8 }}
          transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
          onClick={() => void playback.seekTo(section.end)}
        >
          {say(labels[section.kind])}
          <ChevronsRight size={20} />
        </motion.button>
      )}
    </AnimatePresence>
  )
}
