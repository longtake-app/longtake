import { Pause, Play, QrCode } from 'lucide-react'

import styles from './TourScene.module.css'

/** Mountains under a low sun: a film that belongs to nobody. */
function Evening({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 160 90" preserveAspectRatio="xMidYMax slice">
      <circle cx="104" cy="36" r="9" fill="#ffe2b0" />
      <path d="M52 90 L96 38 L118 62 L134 48 L172 90 Z" fill="#33356f" />
      <path d="M-20 90 L40 30 L64 58 L78 46 L124 90 Z" fill="#171a3d" />
    </svg>
  )
}

/** A PC and a phone. What moves in them belongs to the step. */
export function TourScene({ step }: { step: number }) {
  return (
    <div className={styles.scene} data-step={step} aria-hidden="true">
      <div className={styles.screen}>
        <Evening className={styles.film} />
        <span className={styles.code}>
          <QrCode size={40} strokeWidth={1.8} />
        </span>
        <span className={styles.sign}>
          <Play size={18} fill="currentColor" />
        </span>
        <span className={styles.bar} />
      </div>
      <div className={styles.phone}>
        <span className={styles.camera}>
          <QrCode size={26} strokeWidth={1.8} />
        </span>
        <span className={styles.remote}>
          <Evening className={styles.cover} />
          <span className={styles.bar} />
          <span className={styles.button}>
            <Play size={11} fill="currentColor" />
            <Pause size={11} fill="currentColor" />
          </span>
        </span>
        <span className={styles.finger} />
      </div>
    </div>
  )
}
