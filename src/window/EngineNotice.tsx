import { CircleAlert, FolderOpen } from 'lucide-react'

import { Button } from '../components/Button'
import { ReelightMark } from '../components/ReelightMark'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { useWords } from '../language/words'
import { openFilms } from './openFiles'
import styles from './Overlays.module.css'

/** Covers the window while a film opens, and says so when it cannot be opened. */
export function EngineNotice() {
  const { say } = useWords()
  const isStarting = engineStore.use((engine) => engine.isStarting)
  const problem = engineStore.use((engine) => engine.problem)
  if (problem) {
    return (
      <div className={styles.notice}>
        <CircleAlert size={36} strokeWidth={1.7} />
        <h2>{say('engine.failed')}</h2>
        <p>{say('engine.failedHint')}</p>
        <div>
          <Button onPress={() => void playback.stop()}>{say('window.back')}</Button>
          <Button icon={FolderOpen} look="main" onPress={() => void openFilms()}>
            {say('welcome.open')}
          </Button>
        </div>
      </div>
    )
  }
  if (!isStarting) return null
  return (
    <div className={styles.notice} role="status">
      <span className={styles.turning}>
        <ReelightMark size={56} />
      </span>
      <p>{say('engine.starting')}</p>
    </div>
  )
}
