import { ArrowLeft, Copy, Minus, Pin, X } from 'lucide-react'

import { shell } from '../bridge/shell'
import { IconButton } from '../components/IconButton'
import { LongtakeMark } from '../components/LongtakeMark'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { useWords } from '../language/words'
import { withoutEnding } from '../text/fileNames'
import { closePanel, setStaysOnTop, viewStore } from './viewStore'
import styles from './TitleBar.module.css'

export function TitleBar({ isShown }: { isShown: boolean }) {
  const { say } = useWords()
  const isRunning = engineStore.use((engine) => engine.isRunning)
  const title = engineStore.use((engine) => engine.title)
  const staysOnTop = viewStore.use((view) => view.staysOnTop)
  const isFullscreen = viewStore.use((view) => view.isFullscreen)
  const isPanelOpen = viewStore.use((view) => view.panel !== null)

  function goToStart() {
    closePanel()
    void playback.stop()
  }

  return (
    <header
      className={styles.bar}
      data-shown={isShown}
      data-beside-panel={isPanelOpen}
      data-tauri-drag-region
    >
      {isRunning ? (
        <>
          <IconButton
            icon={ArrowLeft}
            size="small"
            side="below"
            label={say('window.back')}
            onPress={goToStart}
          />
          <span className={styles.title} data-tauri-drag-region>
            {withoutEnding(title)}
          </span>
        </>
      ) : (
        <span className={styles.name} data-tauri-drag-region>
          <LongtakeMark size={20} />
          Longtake
        </span>
      )}
      <span className={styles.gap} data-tauri-drag-region />
      <IconButton
        icon={Pin}
        size="small"
        side="below"
        action="toggleStaysOnTop"
        label={say('window.stayOnTop')}
        isOn={staysOnTop}
        onPress={() => void setStaysOnTop(!staysOnTop)}
      />
      {!isFullscreen && <WindowButtons />}
    </header>
  )
}

function WindowButtons() {
  const { say } = useWords()
  const { window } = shell()
  return (
    <div className={styles.windowButtons}>
      <button
        type="button"
        aria-label={say('window.minimize')}
        onClick={() => void window.minimize()}
      >
        <Minus size={17} />
      </button>
      <button
        type="button"
        aria-label={say('window.maximize')}
        onClick={() => void window.toggleMaximize()}
      >
        <Copy size={14} />
      </button>
      <button
        type="button"
        className={styles.close}
        aria-label={say('window.close')}
        onClick={() => void window.close()}
      >
        <X size={18} />
      </button>
    </div>
  )
}
