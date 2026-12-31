import { ending } from '../text/fileNames'
import styles from './FilmCover.module.css'
import { LongtakeMark } from './LongtakeMark'

/** Stands where a picture is missing or not there yet. It takes the size of its place. */
export function FilmCover() {
  return (
    <span className={styles.cover} aria-hidden="true">
      <LongtakeMark size="34%" />
    </span>
  )
}

/** "MKV", "FLAC": what kind of file it is. */
export function FileKind({ file }: { file: string }) {
  // An address ends in a place and not in a kind.
  const kind = file.includes('://') ? 'web' : ending(file)
  return kind ? <span className={styles.kind}>{kind.toUpperCase()}</span> : null
}
