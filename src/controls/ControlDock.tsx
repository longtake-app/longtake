import {
  Blocks,
  Cast,
  ListVideo,
  Maximize,
  MessageSquareText,
  Minimize,
  Pause,
  Play,
  Settings,
  SkipBack,
  SkipForward,
  Undo2,
  type LucideIcon,
} from 'lucide-react'

import { castStore } from '../cast/castStore'
import { IconButton } from '../components/IconButton'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { useWords, type WordName } from '../language/words'
import { Fold } from '../movement/Fold'
import { settingsStore } from '../settings/settingsStore'
import { setFullscreen, togglePanel, viewStore, type PanelName } from '../window/viewStore'
import styles from './ControlDock.module.css'
import { PictureMarks } from './PictureMarks'
import { SeekBar } from './SeekBar'
import { SkipButton } from './SkipButton'
import { SpeedControl } from './SpeedControl'
import { TimeText } from './TimeText'
import { VolumeControl } from './VolumeControl'

const panels: { name: PanelName; icon: LucideIcon; label: WordName }[] = [
  { name: 'tracks', icon: MessageSquareText, label: 'control.tracks' },
  { name: 'queue', icon: ListVideo, label: 'control.queue' },
  { name: 'cast', icon: Cast, label: 'control.cast' },
  { name: 'extensions', icon: Blocks, label: 'control.extensions' },
  { name: 'settings', icon: Settings, label: 'control.settings' },
]

/** The same as between the buttons in ControlDock.module.css. */
const BUTTON_GAP = 2
/** Left out where the dock is narrow: every open panel leads to them. */
const SPARE: PanelName[] = ['cast', 'extensions']

export function ControlDock() {
  return (
    <div className={styles.dock}>
      <SeekBar />
      <div className={styles.row}>
        <PlayingButtons />
        <VolumeControl />
        <TimeText />
        <span className={styles.gap} />
        <PictureMarks />
        <SpeedControl />
        <PanelButtons />
      </div>
    </div>
  )
}

function PlayingButtons() {
  const { say } = useWords()
  const isPaused = engineStore.use((engine) => engine.isPaused)
  const isAtEnd = engineStore.use((engine) => engine.isAtEnd)
  const hasQueue = engineStore.use((engine) => engine.queue.length > 1)
  const isFirst = engineStore.use((engine) => engine.queue[0]?.current === true)
  const isLast = engineStore.use((engine) => engine.queue.at(-1)?.current === true)
  const seconds = settingsStore.use((settings) => settings.skipSeconds)
  const label = isAtEnd ? 'control.again' : isPaused ? 'control.play' : 'control.pause'
  return (
    <div className={styles.group}>
      <IconButton
        icon={isAtEnd ? Undo2 : isPaused ? Play : Pause}
        label={say(label)}
        action="togglePlaying"
        size="large"
        isFilled={!isAtEnd}
        onPress={() => void playback.togglePlaying()}
      />
      <SkipButton
        seconds={seconds}
        direction="back"
        label={say('control.skipBack', { seconds })}
        action="skipBack"
        onPress={() => void playback.seekBy(-seconds)}
      />
      <SkipButton
        seconds={seconds}
        direction="forward"
        label={say('control.skipForward', { seconds })}
        action="skipForward"
        onPress={() => void playback.seekBy(seconds)}
      />
      <Fold way="across" gap={BUTTON_GAP}>
        {hasQueue && (
          <div className={styles.group}>
            <span className={styles.spare}>
              <IconButton
                icon={SkipBack}
                label={say('control.previousFilm')}
                action="previousFilm"
                isDisabled={isFirst}
                onPress={() => void playback.previousFilm()}
              />
            </span>
            <IconButton
              icon={SkipForward}
              label={say('control.nextFilm')}
              action="nextFilm"
              isDisabled={isLast}
              onPress={() => void playback.nextFilm()}
            />
          </div>
        )}
      </Fold>
    </div>
  )
}

function PanelButtons() {
  const { say } = useWords()
  const openPanel = viewStore.use((view) => view.panel)
  const isFullscreen = viewStore.use((view) => view.isFullscreen)
  const isCasting = castStore.use((cast) => cast.television !== null)
  return (
    <div className={styles.group}>
      {panels.map(({ name, icon, label }) => (
        <span key={name} className={SPARE.includes(name) ? styles.spare : styles.kept}>
          <IconButton
            icon={icon}
            label={say(label)}
            isOn={openPanel === name || (name === 'cast' && isCasting)}
            onPress={() => togglePanel(name)}
          />
        </span>
      ))}
      <IconButton
        icon={isFullscreen ? Minimize : Maximize}
        label={say(isFullscreen ? 'control.leaveFullscreen' : 'control.fullscreen')}
        action="toggleFullscreen"
        onPress={() => void setFullscreen(!isFullscreen)}
      />
    </div>
  )
}
