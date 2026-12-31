import { FileKind, FilmCover } from '../components/FilmCover'
import { engineStore } from '../engine/engineStore'
import { plainTitle } from '../text/fileNames'
import styles from './SoundCover.module.css'

/** Music without a cover of its own has nothing to look at, so ours stands there. */
export function SoundCover() {
  const hasPicture = engineStore.use((engine) =>
    engine.tracks.some((track) => track.type === 'video'),
  )
  const isKnown = engineStore.use((engine) => engine.tracks.length > 0)
  const file = engineStore.use((engine) => engine.file)
  const title = engineStore.use((engine) => engine.title)
  if (hasPicture || !isKnown || !file) return null
  return (
    <div className={styles.place}>
      <div className={styles.cover}>
        <FilmCover />
        <span className={styles.kind}>
          <FileKind file={file} />
        </span>
      </div>
      <strong>{plainTitle(title)}</strong>
    </div>
  )
}
