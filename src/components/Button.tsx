import type { LucideIcon } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'

import styles from './Button.module.css'
import { DrawnCheck } from './DrawnCheck'
import { joinNames } from './joinNames'
import { useWorkPhase } from './useWorkPhase'
import { WorkFill } from './WorkFill'

interface ButtonProperties {
  children: ReactNode
  onPress: () => void
  icon?: LucideIcon
  look?: 'main' | 'usual' | 'quiet' | 'danger'
  isDisabled?: boolean
  /** What was pressed is being done: the button shows it, and a tick when it went well. */
  isWorking?: boolean
  /** How far it is, between 0 and 1, where that is known. */
  share?: number | null
  hasFailed?: boolean
}

export function Button(properties: ButtonProperties) {
  const { children, onPress, icon: Icon, look = 'usual', isDisabled, share = null } = properties
  const { isWorking = false, hasFailed = false } = properties
  const phase = useWorkPhase(isWorking, hasFailed)
  const button = useRef<HTMLButtonElement>(null)
  const isResting = phase === 'resting'
  // Its words change while it works, and its neighbours should not move for that.
  useLayoutEffect(() => {
    const element = button.current
    if (!element) return
    if (isResting) element.style.minWidth = ''
    else element.style.minWidth ||= `${element.offsetWidth}px`
  }, [isResting])
  const content = (
    <>
      {phase === 'done' ? <DrawnCheck /> : Icon && <Icon size={18} strokeWidth={2} />}
      {children}
      {phase === 'working' && share !== null && (
        <span className={styles.share}>{Math.round(share * 100)}%</span>
      )}
    </>
  )
  return (
    <button
      ref={button}
      type="button"
      className={joinNames(styles.button, styles[look])}
      data-phase={phase}
      aria-busy={phase === 'working'}
      disabled={isDisabled || phase === 'working'}
      onClick={onPress}
    >
      {content}
      {!isResting && (
        <WorkFill share={share} isDone={phase === 'done'}>
          {content}
        </WorkFill>
      )}
    </button>
  )
}
