import { Clapperboard } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'

import { shell } from '../bridge/shell'
import { engineStore } from '../engine/engineStore'
import { useWords } from '../language/words'
import styles from './Overlays.module.css'
import { takeDropped } from './openFiles'

/** Lights up while files are held over the window. */
export function DropTarget() {
  const { say } = useWords()
  const [isOver, setIsOver] = useState(false)
  useEffect(() => {
    const listening = shell().window.onDrop((drop) => {
      setIsOver(drop.kind === 'over')
      if (drop.kind === 'dropped') void takeDropped(drop.files, engineStore.read().isRunning)
    })
    return () => void listening.then((stop) => stop())
  }, [])
  return (
    <AnimatePresence>
      {isOver && (
        <motion.div
          className={styles.drop}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
        >
          <Clapperboard size={40} strokeWidth={1.6} />
          {say('welcome.dropHere')}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
