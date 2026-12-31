import { Play, Plus } from 'lucide-react'
import { useState } from 'react'

import { AddressField } from '../components/AddressField'
import { playback } from '../engine/playback'
import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { programStore } from '../settings/programStore'
import { readAddress } from './addresses'
import styles from './OpenAddress.module.css'

/** For a film on the web. While one plays it goes to the end of the queue. */
export function OpenAddress({ intoQueue = false }: { intoQueue?: boolean }) {
  const { say } = useWords()
  const [isWrong, setIsWrong] = useState(false)
  const readsWebsites = programStore.use((program) => program.readsWebsites)

  function give(text: string) {
    const address = readAddress(text)
    setIsWrong(address === null)
    if (address) void (intoQueue ? playback.addToQueue(address) : playback.open([address]))
  }

  return (
    <div className={styles.place}>
      <AddressField
        label={say('address.label')}
        placeholder={say('address.example')}
        icon={intoQueue ? Plus : Play}
        buttonText={say(intoQueue ? 'address.add' : 'address.play')}
        hasFocus={!intoQueue}
        onGive={give}
      />
      <Fold>{isWrong && <p role="alert">{say('address.wrong')}</p>}</Fold>
      <Fold>{!readsWebsites && <p>{say('address.needsReader')}</p>}</Fold>
    </div>
  )
}
