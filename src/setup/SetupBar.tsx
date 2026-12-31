import { X } from 'lucide-react'

import { shell } from '../bridge/shell'
import { close } from './choices'
import { LanguageMenu } from './LanguageMenu'
import styles from './SetupBar.module.css'
import { setupStore } from './setupStore'
import { useSetupWords } from './setupWords'

/** Moves the window, chooses the language and closes. While it works there is nothing to press. */
export function SetupBar() {
  const say = useSetupWords()
  const isWorking = setupStore.use((state) => state.stage === 'working')
  return (
    <header className={styles.bar} onPointerDown={() => void shell().window.startDragging()}>
      <span>Longtake</span>
      <div
        className={styles.tools}
        data-hidden={isWorking}
        inert={isWorking}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <LanguageMenu label={say('window.language')} />
        <button
          type="button"
          className={styles.close}
          aria-label={say('window.close')}
          onClick={() => void close()}
        >
          <X size={17} />
        </button>
      </div>
    </header>
  )
}
