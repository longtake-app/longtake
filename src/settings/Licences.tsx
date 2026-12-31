import { useState } from 'react'

import { Button } from '../components/Button'
import { Sheet } from '../components/Sheet'
import { useWords } from '../language/words'
import styles from './Licences.module.css'

/** Written by `development/gatherLicences.mjs` when the program is built. */
const LICENCES = './licences.txt'

export function Licences() {
  const { say } = useWords()
  const [text, setText] = useState('')
  const [isShown, setIsShown] = useState(false)
  const open = async () => {
    setIsShown(true)
    if (!text) setText(await (await fetch(LICENCES)).text())
  }
  return (
    <>
      <Button onPress={() => void open()}>{say('settings.licences')}</Button>
      <Sheet title={say('settings.licences')} isShown={isShown} onClose={() => setIsShown(false)}>
        <pre className={styles.text}>{text}</pre>
      </Sheet>
    </>
  )
}
