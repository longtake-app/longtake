import { AnimatePresence, usePresence } from 'motion/react'
import { useEffect, useState, type CSSProperties } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { engineStore } from '../engine/engineStore'
import { useWords } from '../language/words'
import styles from './OpeningScene.module.css'

const { drawMilliseconds, revealMilliseconds } = interfaceConfiguration.opening

/**
 * What is seen while the program or a film opens: the line of the mark is drawn in one go, and the
 * play sign it makes grows until what was behind it fills the window.
 */
export function OpeningScene() {
  const isStarting = engineStore.use((engine) => engine.isStarting)
  const hasBegun = useOnceDrawn()
  return <AnimatePresence>{(isStarting || !hasBegun) && <Scene />}</AnimatePresence>
}

/** The program itself opens once, and the line is drawn to its end then. */
function useOnceDrawn(): boolean {
  const [isDrawn, setIsDrawn] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setIsDrawn(true), drawMilliseconds)
    return () => clearTimeout(timer)
  }, [])
  return isDrawn
}

function Scene() {
  const { say } = useWords()
  const [isPresent, goAway] = usePresence()
  useEffect(() => {
    if (isPresent) return
    const timer = setTimeout(goAway, revealMilliseconds)
    return () => clearTimeout(timer)
  }, [isPresent, goAway])
  const times = {
    '--draw': `${drawMilliseconds}ms`,
    '--reveal': `${revealMilliseconds}ms`,
  } as CSSProperties
  return (
    <div className={styles.scene} data-leaving={!isPresent} style={times} role="status">
      <svg className={styles.mark} viewBox="24 56 440 440" aria-hidden="true">
        <path
          className={styles.first}
          pathLength="1"
          d="M176 372V150q0-56 49-30l176 94q46 25 0 50"
        />
        <path className={styles.gap} pathLength="1" d="M401 264 62 446" />
        <path className={styles.last} pathLength="1" d="M401 264 62 446" />
      </svg>
      <p>{say('engine.starting')}</p>
    </div>
  )
}
