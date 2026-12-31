import { useState } from 'react'

import { Button } from '../components/Button'
import { Sheet } from '../components/Sheet'
import { useWords } from '../language/words'
import styles from './Licences.module.css'

/** Written by `development/gatherLicences.mjs` when the program is built. */
const LICENCES = './licences.txt'
const LINES_IN_A_PART = 60

/** Thousands of lines, in parts: only those in sight are drawn, and the page opens smoothly. */
function partsOf(text: string): string[] {
  const lines = text.split('\n')
  const count = Math.ceil(lines.length / LINES_IN_A_PART)
  return Array.from({ length: count }, (_nothing, number) =>
    lines.slice(number * LINES_IN_A_PART, (number + 1) * LINES_IN_A_PART).join('\n'),
  )
}

export function Licences() {
  const { say } = useWords()
  const [parts, setParts] = useState<string[]>([])
  const [isShown, setIsShown] = useState(false)
  // Read first: a page that is empty at first would jump to its size while it rises.
  const open = async () => {
    if (parts.length === 0) setParts(partsOf(await (await fetch(LICENCES)).text()))
    setIsShown(true)
  }
  return (
    <>
      <Button onPress={() => void open()}>{say('settings.licences')}</Button>
      <Sheet
        title={say('settings.licences')}
        isShown={isShown}
        isNarrow
        onClose={() => setIsShown(false)}
      >
        {parts.map((part, number) => (
          <pre key={number} className={styles.text}>
            {part}
          </pre>
        ))}
      </Sheet>
    </>
  )
}
