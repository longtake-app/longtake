import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { useEffect } from 'react'

import { EndPage } from './EndPage'
import { QuestionPage } from './QuestionPage'
import { SetupBar } from './SetupBar'
import { SetupMark } from './SetupMark'
import { setupStore } from './setupStore'
import styles from './SetupWindow.module.css'
import { addsEngine } from './work'
import { WorkPage } from './WorkPage'

const arriving = { duration: 0.42, ease: [0.32, 0.72, 0, 1], delay: 0.08 } as const
const leaving = { duration: 0.16, ease: 'linear' } as const

/** Beside the logo something is asked or told; while it works the logo stands in the middle. */
export function SetupWindow() {
  const stage = setupStore.use((state) => state.stage)
  const question = setupStore.use((state) => state.question)
  const end = setupStore.use((state) => state.end)
  const language = setupStore.use((state) => state.language)
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const pages = {
    ready: { name: question, page: <QuestionPage question={question} />, from: { x: 36, y: 0 } },
    working: { name: 'working', page: <WorkPage />, from: { x: 0, y: 18 } },
    end: { name: end, page: <EndPage end={end} />, from: { x: 36, y: 0 } },
  }
  const { name, page, from } = pages[stage]
  return (
    <MotionConfig reducedMotion="user">
      <main className={styles.window} data-stage={stage} data-adds={addsEngine()}>
        <SetupBar />
        <div className={styles.mark}>
          <SetupMark />
        </div>
        <AnimatePresence initial={false}>
          <motion.section
            key={`${stage}-${name}-${language}`}
            className={stage === 'working' ? styles.below : styles.beside}
            initial={{ opacity: 0, ...from }}
            animate={{ opacity: 1, x: 0, y: 0, transition: arriving }}
            exit={{ opacity: 0, pointerEvents: 'none', transition: leaving }}
          >
            {page}
          </motion.section>
        </AnimatePresence>
      </main>
    </MotionConfig>
  )
}
