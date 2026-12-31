import { Square, Tv } from 'lucide-react'

import { Button } from '../components/Button'
import { FilmCover } from '../components/FilmCover'
import { useMomentPicture } from '../controls/useMomentPicture'
import { engineStore } from '../engine/engineStore'
import { useWords } from '../language/words'
import styles from './CastScene.module.css'
import { castStore, stopCast } from './castStore'

/** Stands in the place of the film while a television shows it. */
export function CastScene() {
  const { say } = useWords()
  const television = castStore.use((cast) => cast.television)
  const isWaiting = castStore.use((cast) => cast.isWaiting)
  const isConverted = castStore.use((cast) => cast.isConverted)
  const file = engineStore.use((engine) => engine.file)
  const moment = engineStore.use((engine) => Math.floor(engine.position / 30) * 30)
  const picture = useMomentPicture(television ? moment : null, file)
  if (!television) return null
  const state = isWaiting ? 'cast.preparing' : 'cast.playingOn'
  return (
    <div className={styles.scene} role="status">
      <div className={styles.screen} data-waiting={isWaiting}>
        {picture ? <img src={picture} alt="" /> : <FilmCover />}
      </div>
      <strong>
        <Tv size={20} strokeWidth={2} />
        {say(state, { name: television.name })}
      </strong>
      {isConverted && <p>{say('cast.converted')}</p>}
      <Button icon={Square} onPress={() => void stopCast()}>
        {say('cast.stop')}
      </Button>
    </div>
  )
}
