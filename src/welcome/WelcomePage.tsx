import { Blocks, FolderOpen, Link, Settings } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'

import { shell } from '../bridge/shell'
import { Button } from '../components/Button'
import { IconButton } from '../components/IconButton'
import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { fading } from '../movement/movement'
import { programStore } from '../settings/programStore'
import { OpenAddress } from '../window/OpenAddress'
import { openFilms } from '../window/openFiles'
import { togglePanel, viewStore } from '../window/viewStore'
import { ContinueWatching } from './ContinueWatching'
import { EngineMissing } from './EngineMissing'
import { historyStore, readHistory } from './historyStore'
import { LongLine } from './LongLine'
import styles from './WelcomePage.module.css'

/** The same as between the parts in WelcomePage.module.css. */
const SECTION_GAP = 52

export function WelcomePage() {
  const isEngineMissing = programStore.use((program) => program.isKnown && !program.engine)
  const entries = historyStore.use((history) => history.entries)
  const isEmpty = historyStore.use((history) => history.isKnown && history.entries.length === 0)
  const isPanelOpen = viewStore.use((view) => view.panel !== null)
  useEffect(() => void readHistory(), [])
  return (
    <main className={styles.page} data-panel={isPanelOpen}>
      <AnimatePresence>
        {entries[0] && <Ambience key={entries[0].identifier} identifier={entries[0].identifier} />}
      </AnimatePresence>
      {isEmpty && <LongLine />}
      <div className={styles.content}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={isEngineMissing ? 'engine' : 'greeting'} {...fading}>
            {isEngineMissing ? <EngineMissing /> : <Greeting />}
          </motion.div>
        </AnimatePresence>
        <Fold gap={SECTION_GAP}>
          {!isEngineMissing && entries.length > 0 && <ContinueWatching entries={entries} />}
        </Fold>
      </div>
    </main>
  )
}

/** The colours of the last film, far out of focus. */
function Ambience({ identifier }: { identifier: string }) {
  return (
    <motion.div className={styles.ambience} {...fading}>
      <img src={shell().pictureAddress(`history/${identifier}`)} alt="" />
    </motion.div>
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
      <Fold>
        {asksAddress && (
          <div className={styles.address}>
            <OpenAddress />
          </div>
        )}
      </Fold>
    </header>
  )
}
