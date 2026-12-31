import { Blocks, FolderOpen, Link, Settings } from 'lucide-react'
import { useEffect, useState } from 'react'

import { shell } from '../bridge/shell'
import { Button } from '../components/Button'
import { IconButton } from '../components/IconButton'
import { useWords } from '../language/words'
import { programStore } from '../settings/programStore'
import { OpenAddress } from '../window/OpenAddress'
import { openFilms } from '../window/openFiles'
import { togglePanel, viewStore } from '../window/viewStore'
import { ContinueWatching } from './ContinueWatching'
import { EngineMissing } from './EngineMissing'
import { historyStore, readHistory } from './historyStore'
import { LongLine } from './LongLine'
import styles from './WelcomePage.module.css'

export function WelcomePage() {
  const isEngineMissing = programStore.use((program) => program.isKnown && !program.engine)
  const entries = historyStore.use((history) => history.entries)
  const isEmpty = historyStore.use((history) => history.isKnown && history.entries.length === 0)
  const isPanelOpen = viewStore.use((view) => view.panel !== null)
  useEffect(() => void readHistory(), [])
  return (
    <main className={styles.page} data-panel={isPanelOpen}>
      {entries[0] && <Ambience identifier={entries[0].identifier} />}
      {isEmpty && <LongLine />}
      <div className={styles.content}>
        {isEngineMissing ? <EngineMissing /> : <Greeting />}
        {!isEngineMissing && entries.length > 0 && <ContinueWatching entries={entries} />}
      </div>
    </main>
  )
}

/** The colours of the last film, far out of focus. */
function Ambience({ identifier }: { identifier: string }) {
  return (
    <div className={styles.ambience}>
      <img src={shell().pictureAddress(`history/${identifier}`)} alt="" />
    </div>
  )
}

function Greeting() {
  const { say } = useWords()
  const [asksAddress, setAsksAddress] = useState(false)
  return (
    <header className={styles.greeting}>
      <h1>{say('welcome.title')}</h1>
      <p>{say('welcome.drop')}</p>
      <div className={styles.actions}>
        <Button icon={FolderOpen} look="main" onPress={() => void openFilms()}>
          {say('welcome.open')}
        </Button>
        <Button icon={Link} onPress={() => setAsksAddress(!asksAddress)}>
          {say('address.open')}
        </Button>
        <IconButton
          icon={Blocks}
          label={say('control.extensions')}
          onPress={() => togglePanel('extensions')}
        />
        <IconButton
          icon={Settings}
          label={say('control.settings')}
          onPress={() => togglePanel('settings')}
        />
      </div>
      {asksAddress && (
        <div className={styles.address}>
          <OpenAddress />
        </div>
      )}
    </header>
  )
}
