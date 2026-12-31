import { Square, Tv } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'

import { Button } from '../components/Button'
import { FilmCover } from '../components/FilmCover'
import { useMomentPicture } from '../controls/useMomentPicture'
import { engineStore } from '../engine/engineStore'
import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { fading } from '../movement/movement'
import styles from './CastScene.module.css'
import { castStore, stopCast } from './castStore'

/** The same as between the parts in CastScene.module.css. */
const GAP = 14

/** Stands in the place of the film while a television shows it. */
export function CastScene() {
  const television = castStore.use((cast) => cast.television)
  return <AnimatePresence>{television && <Scene name={television.name} />}</AnimatePresence>
}

function Scene({ name }: { name: string }) {
  const { say } = useWords()
  const isWaiting = castStore.use((cast) => cast.isWaiting)
  const isConverted = castStore.use((cast) => cast.isConverted)
  const file = engineStore.use((engine) => engine.file)
  const moment = engineStore.use((engine) => Math.floor(engine.position / 30) * 30)
  const picture = useMomentPicture(moment, file)
  const state = isWaiting ? 'cast.preparing' : 'cast.playingOn'
  return (
    <motion.div className={styles.scene} role="status" {...fading}>
      <div className={styles.screen} data-waiting={isWaiting}>
        {picture ? <img src={picture} alt="" /> : <FilmCover />}
      </div>
      <strong>
        <Tv size={20} strokeWidth={2} />
        {say(state, { name })}
      </strong>
      <Fold gap={GAP}>{isConverted && <p>{say('cast.converted')}</p>}</Fold>
      <Button icon={Square} onPress={() => void stopCast()}>
        {say('cast.stop')}
      </Button>
    </motion.div>
  )
}
