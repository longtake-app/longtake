import { CircleAlert, FolderOpen } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'

import { Button } from '../components/Button'
import type { EngineState } from '../engine/engineTypes'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { useWords } from '../language/words'
import { fading } from '../movement/movement'
import { openFilms } from './openFiles'
import styles from './Overlays.module.css'

/** Says so when a film cannot be opened, and leads on. */
export function EngineNotice() {
  const problem = engineStore.use((engine) => engine.problem)
  return <AnimatePresence>{problem && <Notice problem={problem} />}</AnimatePresence>
}

function Notice({ problem }: { problem: NonNullable<EngineState['problem']> }) {
  const { say } = useWords()
  const { needed, installed = '' } = problem
  return (
    <motion.div className={styles.notice} role="alert" {...fading}>
      <CircleAlert size={36} strokeWidth={1.7} />
      <h2>{say(needed ? 'engine.tooOld' : 'engine.failed')}</h2>
      <p>{needed ? say('engine.tooOldHint', { needed, installed }) : say('engine.failedHint')}</p>
      <div>
        <Button onPress={() => void playback.stop()}>{say('window.back')}</Button>
        <Button icon={FolderOpen} look="main" onPress={() => void openFilms()}>
          {say('welcome.open')}
        </Button>
      </div>
    </motion.div>
  )
}
