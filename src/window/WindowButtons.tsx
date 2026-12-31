import { useEffect, useState } from 'react'

import { shell } from '../bridge/shell'
import { describe } from '../components/describe'
import { useWords } from '../language/words'
import styles from './TitleBar.module.css'

/** Drawn as fine as those of Windows, so that they do not compete with the title. */
const shapes = {
  minimize: 'M0 5.5h10',
  maximize: 'M.5 .5h9v9h-9z',
  restore: 'M2.5 2.5v-2h7v7h-2M.5 2.5h7v7h-7z',
  close: 'M.5 .5l9 9M9.5 .5l-9 9',
}

function Shape({ name }: { name: keyof typeof shapes }) {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d={shapes[name]} fill="none" stroke="currentColor" />
    </svg>
  )
}

function useMaximized(): boolean {
  const [isMaximized, setIsMaximized] = useState(false)
  useEffect(() => {
    const read = () => void shell().window.isMaximized().then(setIsMaximized)
    read()
    window.addEventListener('resize', read)
    return () => window.removeEventListener('resize', read)
  }, [])
  return isMaximized
}

export function WindowButtons() {
  const { say } = useWords()
  const { window } = shell()
  const isMaximized = useMaximized()
  const size = isMaximized ? 'restore' : 'maximize'
  const buttons = [
    { name: 'minimize', press: window.minimize },
    { name: size, press: window.toggleMaximize },
    { name: 'close', press: window.close },
  ] as const
  return (
    <div className={styles.windowButtons}>
      {buttons.map(({ name, press }) => (
        <button
          key={name}
          type="button"
          className={name === 'close' ? styles.close : undefined}
          aria-label={say(`window.${name}`)}
          onClick={() => void press()}
          {...describe({ text: say(`window.${name}`), side: 'below' })}
        >
          <Shape name={name} />
        </button>
      ))}
    </div>
  )
}
