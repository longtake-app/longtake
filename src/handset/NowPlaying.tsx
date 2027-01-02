import { ListVideo, MessageSquareText } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'

import { useWords } from '../language/words'
import { fading } from '../movement/movement'
import type { Scene, SceneFilm } from '../phone/phoneTypes'
import { formatTime } from '../text/formatTime'
import { Ambience } from './Ambience'
import styles from './NowPlaying.module.css'
import { QueueSheet } from './QueueSheet'
import { SeekStrip } from './SeekStrip'
import { Sheet } from './Sheet'
import { TracksSheet } from './TracksSheet'
import { Transport } from './Transport'
import { usePosition } from './usePosition'
import { useStill } from './useStill'
import { VolumeStrip } from './VolumeStrip'

type SheetName = 'tracks' | 'queue'

export function NowPlaying({ scene, film }: { scene: Scene; film: SceneFilm }) {
  const { say } = useWords()
  const position = usePosition()
  const [aimed, setAimed] = useState<number | null>(null)
  const [sheet, setSheet] = useState<SheetName | null>(null)
  const still = useStill(film.title, aimed ?? position, aimed !== null)
  const current = film.queue.find((entry) => entry.isCurrent)
  return (
    <>
      <Ambience picture={still} />
      <section className={styles.film}>
        <div className={styles.picture} data-aimed={aimed !== null} data-paused={film.isPaused}>
          <AnimatePresence initial={false}>
            {still && <motion.img key={still} src={still} alt="" draggable={false} {...fading} />}
          </AnimatePresence>
          <AnimatePresence>
            {aimed !== null && (
              <motion.strong key="time" className={styles.aimed} {...fading}>
                {formatTime(aimed)}
              </motion.strong>
            )}
          </AnimatePresence>
        </div>
        <div className={styles.controls}>
          <header className={styles.title}>
            <h1>{film.title}</h1>
            {current && film.queue.length > 1 && (
              <p>{say('window.place', { place: current.place + 1, count: film.queue.length })}</p>
            )}
          </header>
          <SeekStrip film={film} position={aimed ?? position} onAim={setAimed} />
          <Transport film={film} skipSeconds={scene.skipSeconds} />
          <VolumeStrip volume={scene.volume} isMuted={scene.isMuted} />
          <nav className={styles.more}>
            <button
              type="button"
              aria-label={say('control.tracks')}
              onClick={() => setSheet('tracks')}
            >
              <MessageSquareText size={20} />
              <span>{say('control.tracks')}</span>
            </button>
            {film.queue.length > 1 && (
              <button
                type="button"
                aria-label={say('control.queue')}
                onClick={() => setSheet('queue')}
              >
                <ListVideo size={20} />
                <span>{say('control.queue')}</span>
              </button>
            )}
          </nav>
        </div>
      </section>
      <Sheet
        isOpen={sheet === 'tracks'}
        title={say('control.tracks')}
        onClose={() => setSheet(null)}
      >
        <TracksSheet film={film} />
      </Sheet>
      <Sheet isOpen={sheet === 'queue'} title={say('control.queue')} onClose={() => setSheet(null)}>
        <QueueSheet queue={film.queue} />
      </Sheet>
    </>
  )
}
