import { Play, X } from 'lucide-react'

import { Button } from '../components/Button'
import { IconButton } from '../components/IconButton'
import type { QueueEntry } from '../engine/engineTypes'
import { playback } from '../engine/playback'
import { useWords } from '../language/words'
import { fileName, withoutEnding } from '../text/fileNames'
import styles from './Offers.module.css'

/** Near the end of a film that has another behind it. It plays by itself when this one is over. */
export function NextOffer({ next, onRefuse }: { next: QueueEntry; onRefuse: () => void }) {
  const { say } = useWords()
  return (
    <div className={styles.next}>
      <div className={styles.nextWords}>
        <span>{say('control.upNext')}</span>
        <strong>{next.title ?? withoutEnding(fileName(next.filename))}</strong>
      </div>
      <Button icon={Play} look="main" onPress={() => void playback.nextFilm()}>
        {say('control.playNow')}
      </Button>
      <IconButton icon={X} size="small" label={say('control.notNow')} onPress={onRefuse} />
    </div>
  )
}
