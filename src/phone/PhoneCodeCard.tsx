import { AnimatePresence, motion } from 'motion/react'

import { LongtakeMark } from '../components/LongtakeMark'
import { useWords } from '../language/words'
import { fading } from '../movement/movement'
import styles from './PhoneCodeCard.module.css'
import type { PhoneCode } from './phoneTypes'

/** The quiet edge that a camera needs around a code, in its squares. */
const EDGE = 3

/** Dark on white in every theme: some cameras do not read it the other way round. */
export function PhoneCodeCard({ code }: { code: PhoneCode | null }) {
  const { say } = useWords()
  return (
    <figure className={styles.card}>
      <div className={styles.code}>
        <AnimatePresence mode="popLayout" initial={false}>
          {code ? (
            <motion.svg
              key={code.drawing}
              viewBox={`${-EDGE} ${-EDGE} ${code.size + 2 * EDGE} ${code.size + 2 * EDGE}`}
              role="img"
              aria-label={say('phone.scan')}
              shapeRendering="crispEdges"
              {...fading}
            >
              <path d={code.drawing} />
            </motion.svg>
          ) : (
            <motion.span key="waiting" className={styles.waiting} {...fading}>
              <LongtakeMark size={44} />
            </motion.span>
          )}
        </AnimatePresence>
        {code && (
          <span
            key={code.drawing}
            className={styles.time}
            style={{ animationDuration: `${code.seconds}s` }}
          />
        )}
      </div>
      <figcaption>
        <strong>{say('phone.scan')}</strong>
        <small>{say('phone.once')}</small>
      </figcaption>
    </figure>
  )
}
