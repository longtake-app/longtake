import { motion } from 'motion/react'
import { useState, type CSSProperties } from 'react'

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

const HIDDEN = { opacity: 0, x: '-50%', y: 8, scale: 0.94 }
const arrival = { duration: 0.18, ease: [0.2, 0.8, 0.2, 1] } as const
const departure = { duration: 0.12, ease: 'linear' } as const

/** What waits at the place of the pointer: the picture, the chapter and the time. */
export function SeekPreview({ seconds, share, title, file, showsPicture }: SeekPreviewProperties) {
  const [isTall, setIsTall] = useState(false)
  const picture = useMomentPicture(showsPicture ? seconds : null, file)
  return (
    <div className={styles.place} style={{ '--share': `${share * 100}%` } as CSSProperties}>
      <motion.div
        className={styles.card}
        initial={HIDDEN}
        animate={{ opacity: 1, x: '-50%', y: 0, scale: 1, transition: arrival }}
        exit={{ ...HIDDEN, transition: departure }}
      >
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
      </motion.div>
    </div>
  )
}
