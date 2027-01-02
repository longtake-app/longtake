import { ArrowLeft, Maximize, Minimize, ScanQrCode } from 'lucide-react'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'

import { LongtakeMark } from '../components/LongtakeMark'
import { useWords } from '../language/words'
import { fading } from '../movement/movement'
import { Fold } from '../movement/Fold'
import type { Scene } from '../phone/phoneTypes'
import styles from './Handset.module.css'
import { handsetStore, press } from './handsetStore'
import { HomeList } from './HomeList'
import { NowPlaying } from './NowPlaying'

export function Handset() {
  const { say } = useWords()
  const { status, scene, isLongLost } = handsetStore.use((handset) => handset)
  const isLost = status === 'lost' || (status === 'connecting' && isLongLost)
  return (
    <MotionConfig reducedMotion="user">
      <main className={styles.handset} data-status={status}>
        {status === 'over' && <Over />}
        {status !== 'over' && !scene && <Waiting />}
        {scene && (
          <>
            <TopBar scene={scene} />
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={scene.film ? 'film' : 'home'}
                className={styles.page}
                inert={status !== 'open'}
                {...fading}
              >
                {scene.film ? (
                  <NowPlaying scene={scene} film={scene.film} />
                ) : (
                  <HomeList history={scene.history} />
                )}
              </motion.div>
            </AnimatePresence>
          </>
        )}
        <div className={styles.notice} role="status">
          <Fold>
            {isLost && (
              <p>
                <i aria-hidden="true" />
                <span>{say(isLongLost ? 'phone.gone' : 'phone.lost')}</span>
              </p>
            )}
          </Fold>
        </div>
      </main>
    </MotionConfig>
  )
}

function TopBar({ scene: { film, isFullscreen } }: { scene: Scene }) {
  const { say } = useWords()
  return (
    <header className={styles.top}>
      {film ? (
        <button
          type="button"
          aria-label={say('window.back')}
          onClick={() => press({ kind: 'leaveFilm' })}
        >
          <ArrowLeft size={22} />
        </button>
      ) : (
        <span />
      )}
      <span className={styles.brand}>
        <LongtakeMark size={22} />
        Longtake
      </span>
      {film && (
        <button
          type="button"
          aria-label={say(isFullscreen ? 'control.leaveFullscreen' : 'control.fullscreen')}
          onClick={() => press({ kind: 'setFullscreen', isFullscreen: !isFullscreen })}
        >
          {isFullscreen ? <Minimize size={21} /> : <Maximize size={21} />}
        </button>
      )}
    </header>
  )
}

function Waiting() {
  return (
    <div className={styles.middle}>
      <span className={styles.breathing}>
        <LongtakeMark size={72} />
      </span>
    </div>
  )
}

function Over() {
  const { say } = useWords()
  return (
    <motion.div className={styles.middle} {...fading}>
      <span className={styles.sign}>
        <ScanQrCode size={44} strokeWidth={1.6} />
      </span>
      <h1>{say('phone.away')}</h1>
      <p>{say('phone.over')}</p>
    </motion.div>
  )
}
