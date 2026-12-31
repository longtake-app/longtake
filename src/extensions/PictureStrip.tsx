import { useState } from 'react'

import styles from './PictureStrip.module.css'

/** Pictures of the store beside one another. One that does not come leaves no gap. */
export function PictureStrip({ pictures }: { pictures: string[] }) {
  const [missing, setMissing] = useState<string[]>([])
  const shown = pictures.filter((picture) => !missing.includes(picture))
  if (shown.length === 0) return null
  return (
    <div className={styles.strip} data-single={shown.length === 1}>
      {shown.map((picture) => (
        <img
          key={picture}
          src={picture}
          alt=""
          loading="lazy"
          onError={() => setMissing((before) => [...before, picture])}
        />
      ))}
    </div>
  )
}
