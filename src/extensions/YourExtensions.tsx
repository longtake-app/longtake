import { FileArchive, FolderPlus, RefreshCw } from 'lucide-react'
import { useState } from 'react'

import { shell } from '../bridge/shell'
import { Button } from '../components/Button'
import { useWords } from '../language/words'
import { ExtensionCard } from './ExtensionCard'
import { checkUpdates, offerFile, sourceStore } from './extensionSources'
import styles from './ExtensionsPanel.module.css'
import { extensionStore, restartForScripts } from './extensionStore'
import type { ExtensionKind } from './extensionTypes'

const filters = ['all', 'panel', 'effect', 'script'] as const
const PACKED_ENDINGS = ['zip', 'longtake']

/** Everything that is there already, with a switch each. */
export function YourExtensions() {
  const { say } = useWords()
  const [filter, setFilter] = useState<'all' | ExtensionKind>('all')
  const extensions = extensionStore.use((store) => store.extensions)
  const needsRestart = extensionStore.use((store) => store.needsRestart)
  const shown = extensions.filter((each) => filter === 'all' || each.kind === filter)
  return (
    <>
      <div className={styles.filters} role="radiogroup" aria-label={say('extensions.filter')}>
        {filters.map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={value === filter}
            onClick={() => setFilter(value)}
          >
            {say(`extensions.${value}`)}
          </button>
        ))}
      </div>
      {needsRestart && (
        <div className={styles.restart}>
          <span>{say('extensions.restart')}</span>
          <Button icon={RefreshCw} onPress={() => void restartForScripts()}>
            {say('extensions.restartNow')}
          </Button>
        </div>
      )}
      {extensions.some((each) => each.origin) && <UpdateCheck />}
      {shown.map((extension) => (
        <ExtensionCard key={extension.identifier} extension={extension} />
      ))}
      {shown.length === 0 && <p className={styles.none}>{say('extensions.none')}</p>}
      <AddButtons />
    </>
  )
}

function UpdateCheck() {
  const { say } = useWords()
  const updates = sourceStore.use((sources) => sources.updates)
  const isChecking = sourceStore.use((sources) => sources.isChecking)
  const count = Object.keys(updates?.versions ?? {}).length
  const unanswered = Object.keys(updates?.problems ?? {}).length
  const found = count > 0 ? say('updates.found', { count }) : say('updates.none')
  // "All is new" would be untrue while one of them gave no answer.
  const answer = unanswered > 0 && count === 0 ? say('updates.unanswered') : found
  return (
    <div className={styles.check}>
      <span aria-live="polite">{updates && !isChecking ? answer : say('updates.hint')}</span>
      <Button
        icon={RefreshCw}
        look="quiet"
        isDisabled={isChecking}
        onPress={() => void checkUpdates()}
      >
        {say(isChecking ? 'updates.checking' : 'updates.check')}
      </Button>
    </div>
  )
}

function AddButtons() {
  const { say } = useWords()

  async function choose(folder: boolean) {
    const [source] = await shell().chooseFiles({
      title: say('extensions.add'),
      name: say('extensions.file'),
      endings: PACKED_ENDINGS,
      folder,
    })
    if (source) await offerFile(source)
  }

  return (
    <section className={styles.add}>
      <h3>{say('extensions.add')}</h3>
      <div>
        <Button icon={FileArchive} onPress={() => void choose(false)}>
          {say('extensions.fromFile')}
        </Button>
        <Button icon={FolderPlus} onPress={() => void choose(true)}>
          {say('extensions.fromFolder')}
        </Button>
      </div>
    </section>
  )
}
