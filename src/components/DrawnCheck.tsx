import styles from './DrawnCheck.module.css'

/** A tick that is drawn in one stroke, for what has just gone well. */
export function DrawnCheck({ size = 18 }: { size?: number }) {
  return (
    <svg className={styles.check} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path pathLength="1" d="m4 12.5 5 5L20 6.5" />
    </svg>
  )
}
