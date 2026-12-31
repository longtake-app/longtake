import { useState } from 'react'

import { FilmCover } from '../components/FilmCover'
import { formatTime } from '../text/formatTime'
import styles from './SeekPreview.module.css'
import { useMomentPicture } from './useMomentPicture'

interface SeekPreviewProperties {
  seconds: number
  share: number
  title: string | null
  file: string | null
  showsPicture: boolean
}

/** What waits at the place of the pointer: the picture, the chapter and the time. */
export function SeekPreview({ seconds, share, title, file, showsPicture }: SeekPreviewProperties) {
  const [isTall, setIsTall] = useState(false)
  const picture = useMomentPicture(showsPicture ? seconds : null, file)
  return (
    <div className={styles.place} style={{ left: `${share * 100}%` }}>
      <div className={styles.card}>
        {picture && (
          <img
            className={styles.picture}
            data-tall={isTall}
            src={picture}
            alt=""
            onLoad={({ currentTarget }) => {
              setIsTall(currentTarget.naturalHeight > currentTarget.naturalWidth)
            }}
          />
        )}
        {showsPicture && !picture && (
          <div className={styles.waiting}>
            <FilmCover />
          </div>
        )}
        <div className={styles.words}>
          {title && <span className={styles.title}>{title}</span>}
          <span className={styles.time}>{formatTime(seconds)}</span>
        </div>
      </div>
    </div>
  )
}
