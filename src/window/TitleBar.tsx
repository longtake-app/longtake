import { ArrowLeft, Pin } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'

import { shell } from '../bridge/shell'
import { isMac } from '../bridge/system'
import { describe } from '../components/describe'
import { IconButton } from '../components/IconButton'
import { LongtakeMark } from '../components/LongtakeMark'
import { engineStore } from '../engine/engineStore'
import { useWords } from '../language/words'
import { fading } from '../movement/movement'
import { fileName, plainTitle } from '../text/fileNames'
import { leaveFilm } from '../welcome/leaveFilm'
import styles from './TitleBar.module.css'
import { restControls, wakeControls } from './presence'
import { closePanel, setStaysOnTop, viewStore } from './viewStore'
import { WindowButtons } from './WindowButtons'

export function TitleBar({ isShown }: { isShown: boolean }) {
  const isRunning = engineStore.use((engine) => engine.isRunning)
  const isFullscreen = viewStore.use((view) => view.isFullscreen)
  const isPanelOpen = viewStore.use((view) => view.panel !== null)
  useMacButtons(isShown)
  return (
    <header
      className={styles.bar}
      data-shown={isShown}
      data-on-film={isRunning}
      data-beside-panel={isPanelOpen}
      data-on-mac={isMac() && !isFullscreen}
      data-tauri-drag-region
      onPointerMove={wakeControls}
      onPointerLeave={restControls}
    >
      <div className={styles.left} data-tauri-drag-region>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={isRunning ? 'film' : 'program'}
            className={styles.words}
            data-tauri-drag-region
            {...fading}
          >
            {isRunning ? <FilmTitle /> : <ProgramName />}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className={styles.right} data-tauri-drag-region>
        {isFullscreen && <Clock />}
        <PinButton />
        {!isFullscreen && !isMac() && <WindowButtons />}
      </div>
    </header>
  )
}

/** macOS draws its three buttons over the page, and they come and go with the title bar. */
function useMacButtons(isShown: boolean): void {
  useEffect(() => {
    if (isMac()) void shell().invoke('window_buttons_show', { isShown })
  }, [isShown])
}

function ProgramName() {
  return (
    <span className={styles.name} data-tauri-drag-region>
      <span className={styles.tile} data-tauri-drag-region>
        <LongtakeMark size={15} />
      </span>
      Longtake
    </span>
  )
}

function FilmTitle() {
  const { say } = useWords()
  const title = engineStore.use((engine) => engine.title)
  const file = engineStore.use((engine) => engine.file)
  const queue = engineStore.use((engine) => engine.queue)
  const place = queue.findIndex((entry) => entry.current === true) + 1

  function goToStart() {
    closePanel()
    void leaveFilm()
  }

  return (
    <>
      <IconButton
        icon={ArrowLeft}
        size="small"
        side="below"
        label={say('window.back')}
        onPress={goToStart}
      />
      <strong
        key={file}
        className={styles.title}
        data-tauri-drag-region
        {...describe({ text: fileName(file ?? title), side: 'below' })}
      >
        {plainTitle(title)}
      </strong>
      {queue.length > 1 && place > 0 && (
        <span key={`place of ${file}`} className={styles.place} data-tauri-drag-region>
          {say('window.place', { place, count: queue.length })}
        </span>
      )}
    </>
  )
}

function PinButton() {
  const { say } = useWords()
  const staysOnTop = viewStore.use((view) => view.staysOnTop)
  return (
    <IconButton
      icon={Pin}
      size="small"
      side="below"
      action="toggleStaysOnTop"
      label={say('window.stayOnTop')}
      isOn={staysOnTop}
      onPress={() => void setStaysOnTop(!staysOnTop)}
    />
  )
}

const MINUTE = 60_000

/** Full screen hides the clock of Windows, and with it the answer to "how late will it be". */
function Clock() {
  const { say, language } = useWords()
  const [now, setNow] = useState(() => Date.now())
  const left = engineStore.use(({ duration, position, speed }) =>
    Math.max(0, Math.round((duration - position) / speed / 60)),
  )
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), MINUTE / 6)
    return () => clearInterval(timer)
  }, [])
  const format = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' })
  return (
    <span className={styles.clock}>
      <strong>{format.format(now)}</strong>
      {left > 0 && say('window.endsAt', { time: format.format(now + left * MINUTE) })}
    </span>
  )
}
