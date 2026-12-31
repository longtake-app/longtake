import { Play, X } from 'lucide-react'
import { useState } from 'react'

import { shell } from '../bridge/shell'
import { describe } from '../components/describe'
import { FileKind, FilmCover } from '../components/FilmCover'
import { IconButton } from '../components/IconButton'
import { playback } from '../engine/playback'
import { useWords } from '../language/words'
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
        {entries.map((entry) => (
          <FilmCard key={entry.identifier} entry={entry} />
        ))}
      </div>
    </section>
  )
}

function FilmCard({ entry }: { entry: HistoryEntry }) {
  const { say } = useWords()
  const [hasPicture, setHasPicture] = useState(true)
  const { identifier, film, title, position, duration, isWatched } = entry
  const time = formatTime(duration - position)
  return (
    <article className={styles.card}>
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
    </article>
  )
}
