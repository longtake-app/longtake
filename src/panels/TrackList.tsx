import { EarOff, FileText, Image, MessagesSquare, Palette, Signpost } from 'lucide-react'
import { Bot, FileInput, Gem, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { describe } from '../components/describe'
import { Flag } from '../components/Flag'
import { codecName, isLossless } from '../engine/codecs'
import type { Track } from '../engine/engineTypes'
import { formOf, isMachineMade, purposeOf, regionOf } from '../engine/trackFacts'
import { describeTrack } from '../engine/tracks'
import { useWords, type Say } from '../language/words'
import { FoldingRows } from '../movement/Fold'
import { Tick } from '../movement/Tick'
import styles from './TrackList.module.css'

interface TrackListProperties {
  tracks: Track[]
  chosen: number | null
  onChoose: (track: number | 'no') => void
  /** Whether nothing at all can be chosen, as with subtitles. */
  canBeOff?: boolean
}

/** The same as between the rows in TrackList.module.css. */
const ROW_GAP = 2

export function TrackList({ tracks, chosen, onChoose, canBeOff }: TrackListProperties) {
  const { say } = useWords()
  if (tracks.length === 0) return <p className={styles.none}>{say('tracks.none')}</p>
  return (
    <div className={styles.list} role="radiogroup">
      {canBeOff && (
        <TrackRow isChosen={chosen === null} onPress={() => onChoose('no')}>
          <span className={styles.words}>{say('tracks.off')}</span>
        </TrackRow>
      )}
      <FoldingRows rows={tracks} keyOf={({ id }) => id} gap={ROW_GAP}>
        {(track) => (
          <TrackRow isChosen={track.id === chosen} onPress={() => onChoose(track.id)}>
            <TrackWords track={track} />
            <TrackBadges track={track} />
          </TrackRow>
        )}
      </FoldingRows>
    </div>
  )
}

interface TrackRowProperties {
  isChosen: boolean
  onPress: () => void
  children: ReactNode
}

function TrackRow({ isChosen, onPress, children }: TrackRowProperties) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={isChosen}
      className={styles.track}
      onClick={onPress}
    >
      <span className={styles.mark}>
        <Tick isShown={isChosen} size={17} />
      </span>
      {children}
    </button>
  )
}

function TrackWords({ track }: { track: Track }) {
  const { say, language } = useWords()
  const { main, details } = describeTrack(track, language, say('tracks.track'))
  return (
    <>
      <Flag region={regionOf(track.lang)} code={track.lang} />
      <span className={styles.words}>
        <span>{main}</span>
        {details.length > 0 && <small>{details.join('  ·  ')}</small>}
      </span>
    </>
  )
}

interface Badge {
  icon: LucideIcon
  text: string
  detail: string
}

const purposeIcons = { commentary: MessagesSquare, hearing: EarOff, signs: Signpost }
const formIcons = { text: FileText, styled: Palette, picture: Image }

/** Only what helps to choose between two tracks of one language. */
function badgesOf(track: Track, say: Say): Badge[] {
  const purpose = purposeOf(track)
  const form = track.type === 'sub' ? formOf(track) : null
  const name = codecName(track) ?? ''
  const badge = (icon: LucideIcon, word: Parameters<Say>[0], more: Parameters<Say>[0]) => ({
    icon,
    text: say(word, { name }),
    detail: say(more, { name }),
  })
  return [
    ...(purpose ? [badge(purposeIcons[purpose], `track.${purpose}`, `track.${purpose}Hint`)] : []),
    ...(isMachineMade(track) ? [badge(Bot, 'track.machine', 'track.machineHint')] : []),
    ...(form ? [badge(formIcons[form], `track.${form}`, `track.${form}Hint`)] : []),
    ...(track.type === 'audio' && isLossless(track)
      ? [badge(Gem, 'track.lossless', 'track.losslessHint')]
      : []),
    ...(track.external ? [badge(FileInput, 'track.external', 'track.externalHint')] : []),
  ]
}

function TrackBadges({ track }: { track: Track }) {
  const { say } = useWords()
  return (
    <span className={styles.badges}>
      {badgesOf(track, say).map(({ icon: Icon, text, detail }) => (
        <span key={text} aria-label={text} {...describe({ text, detail })}>
          <Icon size={15} strokeWidth={2} />
        </span>
      ))}
    </span>
  )
}
