import { Plus, X } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'

import { Button } from '../components/Button'
import { describe } from '../components/describe'
import { IconButton } from '../components/IconButton'
import { Switch } from '../components/Switch'
import { sectionsOf } from '../engine/chapters'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { useWords } from '../language/words'
import { ending, fileName, plainTitle } from '../text/fileNames'
import { formatTime } from '../text/formatTime'
import { OpenAddress } from '../window/OpenAddress'
import { chooseFilms } from '../window/openFiles'
import { PanelRow, PanelSection } from './PanelSection'
import styles from './QueuePanel.module.css'

export function QueuePanel() {
  const { say } = useWords()
  const repeats = engineStore.use((engine) => engine.repeatsFile)
  return (
    <>
      <ChapterSection />
      <FilmSection />
      <PanelRow label={say('queue.repeat')}>
        <Switch
          label={say('queue.repeat')}
          isOn={repeats}
          onChange={(isOn) => void playback.repeatFile(isOn)}
        />
      </PanelRow>
      <RepeatedPart />
    </>
  )
}

function RepeatedPart() {
  const { say } = useWords()
  const from = engineStore.use((engine) => engine.repeatFrom)
  const until = engineStore.use((engine) => engine.repeatUntil)
  const next = until === null ? 'queue.markEnd' : 'queue.stopRepeating'
  const ends = [from, until].filter((end) => end !== null).map(formatTime)
  return (
    <PanelRow label={say('queue.repeatPart')} hint={ends.join(' - ') || undefined}>
      <Button onPress={() => void playback.markRepeat()}>
        {say(from === null ? 'queue.markBeginning' : next)}
      </Button>
    </PanelRow>
  )
}

function ChapterSection() {
  const { say } = useWords()
  const chapters = engineStore.use((engine) => engine.chapters)
  const duration = engineStore.use((engine) => engine.duration)
  const position = engineStore.use((engine) => Math.floor(engine.position))
  const sections = useMemo(() => sectionsOf(chapters, duration), [chapters, duration])
  if (sections.length < 2) return null
  return (
    <PanelSection title={say('queue.chapters')}>
      <div className={styles.list}>
        {sections.map((section, number) => (
          <button
            key={section.start}
            type="button"
            className={styles.entry}
            aria-current={section.start <= position && position < section.end}
            onClick={() => void playback.seekTo(section.start)}
          >
            <span>{section.title ?? say('queue.chapter', { number: number + 1 })}</span>
            <time>{formatTime(section.start)}</time>
          </button>
        ))}
      </div>
    </PanelSection>
  )
}

function FilmSection() {
  const { say } = useWords()
  const queue = engineStore.use((engine) => engine.queue)
  const current = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    current.current?.scrollIntoView({ block: 'center' })
  }, [])

  async function add() {
    for (const file of await chooseFilms()) await playback.addToQueue(file)
  }

  return (
    <PanelSection title={say('queue.title')}>
      <div className={styles.list}>
        {queue.map((entry, position) => (
          <div key={`${position}-${entry.filename}`} className={styles.film}>
            <button
              ref={entry.current ? current : undefined}
              type="button"
              className={styles.entry}
              aria-current={entry.current ?? false}
              onClick={() => void playback.playQueued(position)}
              {...describe({ text: fileName(entry.filename), side: 'left' })}
            >
              <span>{plainTitle(entry.title ?? fileName(entry.filename))}</span>
              <small>{ending(entry.filename).toUpperCase()}</small>
            </button>
            {!entry.current && (
              <IconButton
                icon={X}
                size="small"
                side="left"
                label={say('queue.remove')}
                onPress={() => void playback.removeQueued(position)}
              />
            )}
          </div>
        ))}
      </div>
      <Button icon={Plus} onPress={() => void add()}>
        {say('queue.add')}
      </Button>
      <div className={styles.address}>
        <OpenAddress intoQueue />
      </div>
    </PanelSection>
  )
}
