import { Play, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'

import { Button } from '../components/Button'
import { IconButton } from '../components/IconButton'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { useWords } from '../language/words'
import { fileName, withoutEnding } from '../text/fileNames'
import { useNextFilm } from './nextFilm'
import styles from './Offers.module.css'

/** Near the end of a film that has another behind it. It plays by itself when this one is over. */
export function NextOffer() {
  const { say } = useWords()
  const [refused, setRefused] = useState<string | null>(null)
  const file = engineStore.use((engine) => engine.file)
  const next = useNextFilm()
  return (
    <AnimatePresence>
      {next && refused !== file && (
        <motion.div
          className={styles.next}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <div className={styles.nextWords}>
            <span>{say('control.upNext')}</span>
            <strong>{next.title ?? withoutEnding(fileName(next.filename))}</strong>
          </div>
          <Button icon={Play} look="main" onPress={() => void playback.nextFilm()}>
            {say('control.playNow')}
          </Button>
          <IconButton
            icon={X}
            size="small"
            label={say('control.notNow')}
            align="end"
            onPress={() => setRefused(file)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
