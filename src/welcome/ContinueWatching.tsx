import { Play, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState, type Ref } from 'react'

import { shell } from '../bridge/shell'
import { describe } from '../components/describe'
import { FileKind, FilmCover } from '../components/FilmCover'
import { IconButton } from '../components/IconButton'
import { playback } from '../engine/playback'
import { useWords } from '../language/words'
import { cardLeaving } from '../movement/movement'
import { plainTitle } from '../text/fileNames'
import { formatTime } from '../text/formatTime'
import { forgetHistory, type HistoryEntry } from './historyStore'
import styles from './ContinueWatching.module.css'

export function ContinueWatching({ entries }: { entries: HistoryEntry[] }) {
  const { say } = useWords()
  return (
    <section className={styles.section}>
      <header>
        <h2>{say('welcome.goOn')}</h2>
        <button type="button" onClick={() => void forgetHistory(null)}>
          {say('welcome.forgetAll')}
        </button>
      </header>
      <div className={styles.grid}>
        <AnimatePresence mode="popLayout" initial={false}>
          {entries.map((entry) => (
            <FilmCard key={entry.identifier} entry={entry} all={entries} />
          ))}
        </AnimatePresence>
      </div>
    </section>
  )
}

interface FilmCardProperties {
  entry: HistoryEntry
  /** A card looks for its new place only when these are others. */
  all: HistoryEntry[]
  ref?: Ref<HTMLElement>
}

function FilmCard({ entry, all, ref }: FilmCardProperties) {
  const { say } = useWords()
  const [hasPicture, setHasPicture] = useState(true)
  const { identifier, film, title, position, duration, isWatched } = entry
  const time = formatTime(duration - position)
  return (
    <motion.article
      ref={ref}
      className={styles.card}
      layout="position"
      layoutDependency={all}
      {...cardLeaving}
    >
      <button type="button" className={styles.open} onClick={() => void playback.open([film])}>
        <span className={styles.picture}>
          {hasPicture ? (
            <img
              src={shell().pictureAddress(`history/${identifier}`)}
              alt=""
              onError={() => setHasPicture(false)}
            />
          ) : (
            <FilmCover />
          )}
          <span className={styles.kind}>
            <FileKind file={film} />
          </span>
          <span className={styles.play}>
            <Play size={22} fill="currentColor" />
          </span>
          <span className={styles.progress}>
            <span style={{ transform: `scaleX(${duration > 0 ? position / duration : 0})` }} />
          </span>
        </span>
        <strong {...describe({ text: title, side: 'below' })}>{plainTitle(title)}</strong>
        <small>{isWatched ? say('welcome.watched') : say('welcome.left', { time })}</small>
      </button>
      <span className={styles.forget}>
        <IconButton
          icon={X}
          size="small"
          side="left"
          label={say('welcome.forget')}
          onPress={() => void forgetHistory(identifier)}
        />
      </span>
    </motion.article>
  )
}
