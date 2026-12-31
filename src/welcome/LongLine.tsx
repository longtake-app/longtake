import styles from './LongLine.module.css'

/**
 * What the first page shows while there is no film to take its colours from: the line of the mark,
 * which comes in from outside the window and draws the play sign. It is drawn once and rests then.
 */
export function LongLine() {
  return (
    <svg className={styles.line} viewBox="24 56 440 440" aria-hidden="true">
      <mask id="long-line-crossing" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
        <path d="M0 0h512v512H0z" fill="white" />
        <path d="M360 286 62 446" stroke="black" strokeWidth="92" />
      </mask>
      <path pathLength="1" d="M-2400 1768 401 264q46-25 0-50L225 120q-49-26-49 30v50" />
      <g mask="url(#long-line-crossing)">
        <path className={styles.end} pathLength="1" d="M176 199v173" />
      </g>
    </svg>
  )
}
