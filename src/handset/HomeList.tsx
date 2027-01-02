import { Play } from 'lucide-react'
import { useEffect, useState } from 'react'

import { LongtakeMark } from '../components/LongtakeMark'
import { useWords } from '../language/words'
import type { SceneLeft } from '../phone/phoneTypes'
import { formatTime } from '../text/formatTime'
import { pictureOf, press } from './handsetStore'
import styles from './HomeList.module.css'

/** Nothing is playing: what can be gone on with, as on the first page of the program. */
export function HomeList({ history }: { history: SceneLeft[] }) {
  const { say } = useWords()
  return (
    <section className={styles.home}>
      <header>
        <h1>{say(history.length > 0 ? 'welcome.goOn' : 'phone.title')}</h1>
        <p>{say(history.length > 0 ? 'phone.idle' : 'phone.empty')}</p>
      </header>
      <div className={styles.grid}>
        {history.map((entry) => (
          <FilmCard key={entry.identifier} entry={entry} />
        ))}
      </div>
    </section>
  )
}

function FilmCard({ entry }: { entry: SceneLeft }) {
  const { say } = useWords()
  const { identifier, title, position, duration, isWatched } = entry
  const cover = useCover(identifier)
  const time = formatTime(duration - position)
  return (
    <button
      type="button"
      className={styles.card}
      onClick={() => press({ kind: 'playAgain', identifier })}
    >
      <span className={styles.picture} data-there={cover !== null}>
        <LongtakeMark size={34} />
        {cover && <img src={cover} alt="" />}
        <span className={styles.play}>
          <Play size={20} fill="currentColor" />
        </span>
        <span className={styles.progress}>
          <span style={{ transform: `scaleX(${duration > 0 ? position / duration : 0})` }} />
        </span>
      </span>
      <strong>{title}</strong>
      <small>{isWatched ? say('welcome.watched') : say('welcome.left', { time })}</small>
    </button>
  )
}

function useCover(identifier: string): string | null {
  const [cover, setCover] = useState<string | null>(null)
  useEffect(() => {
    let isWanted = true
    let address: string | null = null
    void pictureOf({ kind: 'history', identifier }).then((found) => {
      address = found
      if (isWanted) setCover(found)
      else if (found) URL.revokeObjectURL(found)
    })
    return () => {
      isWanted = false
      if (address) URL.revokeObjectURL(address)
    }
  }, [identifier])
  return cover
}
