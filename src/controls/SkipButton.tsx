import { joinNames } from '../components/joinNames'
import { Tooltip } from '../components/Tooltip'
import buttonStyles from '../components/IconButton.module.css'
import styles from './SkipButton.module.css'

interface SkipButtonProperties {
  seconds: number
  direction: 'back' | 'forward'
  label: string
  action: string
  onPress: () => void
}

/** The arrow with the number of seconds in it, so that nobody has to try how far it goes. */
export function SkipButton({ seconds, direction, label, action, onPress }: SkipButtonProperties) {
  return (
    <Tooltip text={label} action={action}>
      <button
        type="button"
        className={joinNames(buttonStyles.button, styles.button)}
        data-direction={direction}
        aria-label={label}
        onClick={onPress}
      >
        <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
          <g className={styles.arrow}>
            <path d="M6.6 8.4A10 10 0 1 1 4 15" />
            <path d="M6.2 3.6v5.2h5.2" />
          </g>
          <text x="14" y="18.4">
            {seconds}
          </text>
        </svg>
      </button>
    </Tooltip>
  )
}
