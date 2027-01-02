import { AudioLines } from 'lucide-react'
import { useEffect, useRef } from 'react'

import type { SceneQueued } from '../phone/phoneTypes'
import { press } from './handsetStore'
import styles from './QueueSheet.module.css'

export function QueueSheet({ queue }: { queue: SceneQueued[] }) {
  const current = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    current.current?.scrollIntoView({ block: 'center' })
  }, [])
  return (
    <ol className={styles.queue}>
      {queue.map(({ place, title, isCurrent }) => (
        <li key={place}>
          <button
            ref={isCurrent ? current : undefined}
            type="button"
            aria-current={isCurrent}
            onClick={() => press({ kind: 'playQueued', place })}
          >
            <span>{isCurrent ? <AudioLines size={18} /> : place + 1}</span>
            <strong>{title}</strong>
          </button>
        </li>
      ))}
    </ol>
  )
}
