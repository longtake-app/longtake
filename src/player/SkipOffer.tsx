import { ChevronsRight } from 'lucide-react'

import type { ChapterKind, Section } from '../engine/chapters'
import { playback } from '../engine/playback'
import { useWords, type WordName } from '../language/words'
import styles from './Offers.module.css'

const labels: Record<ChapterKind, WordName> = {
  introduction: 'control.skipIntroduction',
  ending: 'control.skipEnding',
  recap: 'control.skipRecap',
  preview: 'control.skipPreview',
}

export function SkipOffer({ section: { kind, end } }: { section: Section }) {
  const { say } = useWords()
  if (!kind) return null
  return (
    <button type="button" className={styles.skip} onClick={() => void playback.seekTo(end)}>
      {say(labels[kind])}
      <ChevronsRight size={20} />
    </button>
  )
}
