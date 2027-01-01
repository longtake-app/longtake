import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Swap } from '../movement/Swap'
import styles from './Button.module.css'
import { DrawnCheck } from './DrawnCheck'
import { joinNames } from './joinNames'
import { useGlidingWidth } from './useGlidingWidth'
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
  /** The work only leads to a question: nothing is finished yet that a tick could stand for. */
  leadsOn?: boolean
}

export function Button(properties: ButtonProperties) {
  const { children, onPress, icon: Icon, look = 'usual', isDisabled, share = null } = properties
  const { isWorking = false, hasFailed = false, leadsOn = false } = properties
  const phase = useWorkPhase(isWorking, hasFailed || leadsOn)
  const isResting = phase === 'resting'
  const button = useGlidingWidth(isResting)
  const content = (
    <>
      {(Icon || phase === 'done') && (
        <Swap name={phase === 'done' ? 'done' : (Icon?.displayName ?? '')}>
          {phase === 'done' ? <DrawnCheck /> : Icon && <Icon size={18} strokeWidth={2} />}
        </Swap>
      )}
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
