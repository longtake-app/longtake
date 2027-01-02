import { ChevronsRight } from 'lucide-react'

import type { Section } from '../engine/chapters'
import { playback } from '../engine/playback'
import { useWords } from '../language/words'
import styles from './Offers.module.css'
import { skipLabels } from './skipLabels'

export function SkipOffer({ section: { kind, end } }: { section: Section }) {
  const { say } = useWords()
  if (!kind) return null
  return (
    <button type="button" className={styles.skip} onClick={() => void playback.seekTo(end)}>
      {say(skipLabels[kind])}
      <ChevronsRight size={20} />
    </button>
  )
}
