import { AnimatePresence } from 'motion/react'
import { useMemo, useRef, type KeyboardEvent } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { sectionAt, sectionsOf, type Section } from '../engine/chapters'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { useWords } from '../language/words'
import { settingsStore } from '../settings/settingsStore'
import { formatTime } from '../text/formatTime'
import { limit } from '../text/numbers'
import styles from './SeekBar.module.css'
import { SeekPreview } from './SeekPreview'
import { useSeeking } from './useSeeking'

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }

export function SeekBar() {
  const { say } = useWords()
  const bar = useRef<HTMLDivElement>(null)
  const position = engineStore.use((engine) => engine.position)
  const duration = engineStore.use((engine) => engine.duration)
  const buffered = engineStore.use((engine) => engine.bufferedUntil)
  const chapters = engineStore.use((engine) => engine.chapters)
  const file = engineStore.use((engine) => engine.file)
  const showsPicture = settingsStore.use((settings) => settings.showsPreview)
  const sections = useMemo(() => sectionsOf(chapters, duration), [chapters, duration])
  const seeking = useSeeking(bar, duration)
  const shown = seeking.dragged === null ? position : seeking.dragged * duration

  function press(event: KeyboardEvent) {
    const { key: pressed } = event
    const direction = STEPS[pressed]
    if (!direction) return
    event.preventDefault()
    void playback.seekBy(direction * interfaceConfiguration.arrowSeconds)
  }

  return (
    <div
      ref={bar}
      className={styles.area}
      data-dragging={seeking.dragged !== null}
      role="slider"
      tabIndex={0}
      aria-label={say('control.position')}
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(shown)}
      aria-valuetext={`${formatTime(shown)} / ${formatTime(duration)}`}
      onKeyDown={press}
      onPointerDown={seeking.press}
      onPointerMove={seeking.move}
      onPointerUp={seeking.release}
      onPointerCancel={seeking.release}
      onPointerLeave={seeking.leave}
    >
      <div className={styles.sections}>
        {sections.map((section) => (
          <SectionBar key={section.start} {...{ section, shown, buffered }} />
        ))}
      </div>
      <RepeatedPart duration={duration} />
      <div
        className={styles.handle}
        style={{ left: `${duration > 0 ? limit(shown / duration, 0, 1) * 100 : 0}%` }}
      />
      <AnimatePresence>
        {seeking.hovered !== null && duration > 0 && (
          <SeekPreview
            key="preview"
            seconds={seeking.hovered * duration}
            share={seeking.hovered}
            title={sectionAt(sections, seeking.hovered * duration)?.title ?? null}
            file={file}
            showsPicture={showsPicture}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function RepeatedPart({ duration }: { duration: number }) {
  const from = engineStore.use((engine) => engine.repeatFrom)
  const until = engineStore.use((engine) => engine.repeatUntil)
  if (from === null || duration <= 0) return null
  const share = (seconds: number) => limit(seconds / duration, 0, 1) * 100
  const right = 100 - share(until ?? from)
  return <div className={styles.repeated} style={{ left: `${share(from)}%`, right: `${right}%` }} />
}

interface SectionBarProperties {
  section: Section
  shown: number
  buffered: number
}

function SectionBar({ section, shown, buffered }: SectionBarProperties) {
  const length = section.end - section.start
  const share = (seconds: number) => limit((seconds - section.start) / length, 0, 1)
  return (
    <div className={styles.section} data-kind={section.kind} style={{ flexGrow: length }}>
      <div className={styles.buffered} style={{ transform: `scaleX(${share(buffered)})` }} />
      <div className={styles.played} style={{ transform: `scaleX(${share(shown)})` }} />
    </div>
  )
}
