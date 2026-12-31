import { Check } from 'lucide-react'

import type { Track } from '../engine/engineTypes'
import { describeTrack } from '../engine/tracks'
import { useWords } from '../language/words'
import styles from './TrackList.module.css'

interface TrackListProperties {
  tracks: Track[]
  chosen: number | null
  onChoose: (track: number | 'no') => void
  /** Whether nothing at all can be chosen, as with subtitles. */
  canBeOff?: boolean
}

export function TrackList({ tracks, chosen, onChoose, canBeOff }: TrackListProperties) {
  const { say } = useWords()
  if (tracks.length === 0) return <p className={styles.none}>{say('tracks.none')}</p>
  return (
    <div className={styles.list} role="radiogroup">
      {canBeOff && (
        <TrackRow
          main={say('tracks.off')}
          details={[]}
          isChosen={chosen === null}
          onPress={() => onChoose('no')}
        />
      )}
      {tracks.map((track) => (
        <TrackEntry
          key={track.id}
          track={track}
          isChosen={track.id === chosen}
          onPress={() => onChoose(track.id)}
        />
      ))}
    </div>
  )
}

interface TrackEntryProperties {
  track: Track
  isChosen: boolean
  onPress: () => void
}

function TrackEntry({ track, ...more }: TrackEntryProperties) {
  const { say, language } = useWords()
  const { main, details } = describeTrack(track, language, say('tracks.track'))
  const external = track.external ? [say('tracks.external')] : []
  return <TrackRow main={main} details={[...details, ...external]} {...more} />
}

interface TrackRowProperties {
  main: string
  details: string[]
  isChosen: boolean
  onPress: () => void
}

function TrackRow({ main, details, isChosen, onPress }: TrackRowProperties) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={isChosen}
      className={styles.track}
      onClick={onPress}
    >
      <span className={styles.mark}>{isChosen && <Check size={17} strokeWidth={2.6} />}</span>
      <span className={styles.words}>
        <span>{main}</span>
        {details.length > 0 && <small>{details.join('  ·  ')}</small>}
      </span>
    </button>
  )
}
