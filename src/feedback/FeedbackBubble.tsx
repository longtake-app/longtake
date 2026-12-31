import { AnimatePresence, motion } from 'motion/react'

import styles from './FeedbackBubble.module.css'
import { feedbackStore } from './feedbackStore'

/** Stays the same bubble while a key is held: only its words and its level change. */
export function FeedbackBubble() {
  const shown = feedbackStore.use((feedback) => feedback.shown)
  const Icon = shown?.icon
  return (
    <div className={styles.place} role="status">
      <AnimatePresence>
        {shown && (
          <motion.div
            className={styles.bubble}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
          >
            {Icon && <Icon size={18} />}
            <span>{shown.text}</span>
            {shown.level !== undefined && (
              <span className={styles.level}>
                <span style={{ transform: `scaleX(${shown.level})` }} />
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
