import { AnimatePresence, motion, type Transition } from 'motion/react'
import { useState, type ReactNode, type Ref } from 'react'

import { engineStore } from '../engine/engineStore'
import { useNextFilm } from './nextFilm'
import { NextOffer } from './NextOffer'
import styles from './Offers.module.css'
import { SkipOffer } from './SkipOffer'
import { useSkippable } from './skippable'

const GLIDE = [0.32, 0.72, 0, 1] as const
/** The place glides, and the light comes evenly: together they are seen as one soft movement. */
const arrival: Transition = {
  duration: 0.46,
  ease: GLIDE,
  opacity: { duration: 0.28, ease: 'linear' },
}
const departure: Transition = { duration: 0.2, ease: 'linear' }

/**
 * What can be pressed above the dock. All of it is one group: when one goes, it leaves its place at
 * once, and what stays glides there instead of falling.
 */
export function Offers() {
  const section = useSkippable()
  const next = useNextFilm()
  const file = engineStore.use((engine) => engine.file)
  const [refused, setRefused] = useState<string | null>(null)
  return (
    <div className={styles.offers}>
      <AnimatePresence mode="popLayout" anchorX="right" anchorY="bottom">
        {next && refused !== file && (
          <Offer key="next">
            <NextOffer next={next} onRefuse={() => setRefused(file)} />
          </Offer>
        )}
        {section && (
          <Offer key={`skip ${section.start}`}>
            <SkipOffer section={section} />
          </Offer>
        )}
      </AnimatePresence>
    </div>
  )
}

function Offer({ children, ref }: { children: ReactNode; ref?: Ref<HTMLDivElement> }) {
  return (
    <motion.div
      ref={ref}
      layout="position"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: departure }}
      transition={arrival}
    >
      {children}
    </motion.div>
  )
}
