import { CircleAlert, FolderOpen } from 'lucide-react'

import { Button } from '../components/Button'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { useWords } from '../language/words'
import { openFilms } from './openFiles'
import styles from './Overlays.module.css'

/** Says so when a film cannot be opened, and leads on. */
export function EngineNotice() {
  const { say } = useWords()
  const problem = engineStore.use((engine) => engine.problem)
  if (!problem) return null
  const { needed, installed = '' } = problem
  return (
    <div className={styles.notice} role="alert">
      <CircleAlert size={36} strokeWidth={1.7} />
      <h2>{say(needed ? 'engine.tooOld' : 'engine.failed')}</h2>
      <p>{needed ? say('engine.tooOldHint', { needed, installed }) : say('engine.failedHint')}</p>
      <div>
        <Button onPress={() => void playback.stop()}>{say('window.back')}</Button>
        <Button icon={FolderOpen} look="main" onPress={() => void openFilms()}>
          {say('welcome.open')}
        </Button>
      </div>
    </div>
  )
}
