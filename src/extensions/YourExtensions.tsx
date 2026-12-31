import { FileArchive, FolderPlus, RefreshCw } from 'lucide-react'
import { motion } from 'motion/react'
import { useId, useState } from 'react'

import { shell } from '../bridge/shell'
import { Button } from '../components/Button'
import { useWords } from '../language/words'
import { Fold, FoldingRows } from '../movement/Fold'
import { choiceGlide } from '../movement/movement'
import { ExtensionCard } from './ExtensionCard'
import { checkUpdates, offerFile, sourceStore } from './extensionSources'
import styles from './ExtensionsPanel.module.css'
import { extensionStore, restartForScripts } from './extensionStore'
import type { ExtensionKind } from './extensionTypes'

const filters = ['all', 'panel', 'effect', 'script'] as const
/** The same as between the rows in ExtensionsPanel.module.css. */
const ROW_GAP = 10
const PACKED_ENDINGS = ['zip', 'longtake']

/** Everything that is there already, with a switch each. */
export function YourExtensions() {
  const { say } = useWords()
  const [filter, setFilter] = useState<'all' | ExtensionKind>('all')
  const light = useId()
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
            {value === filter && (
              <motion.span layoutId={light} className={styles.light} transition={choiceGlide} />
            )}
            <span>{say(`extensions.${value}`)}</span>
          </button>
        ))}
      </div>
      <Fold gap={ROW_GAP}>
        {needsRestart && (
          <div className={styles.restart}>
            <span>{say('extensions.restart')}</span>
            <Button icon={RefreshCw} onPress={() => void restartForScripts()}>
              {say('extensions.restartNow')}
            </Button>
          </div>
        )}
      </Fold>
      <Fold gap={ROW_GAP}>{extensions.some((each) => each.origin) && <UpdateCheck />}</Fold>
      <FoldingRows rows={shown} keyOf={({ identifier }) => identifier} gap={ROW_GAP}>
        {(extension) => <ExtensionCard extension={extension} />}
      </FoldingRows>
      <Fold gap={ROW_GAP}>
        {shown.length === 0 && <p className={styles.none}>{say('extensions.none')}</p>}
      </Fold>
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
        isWorking={isChecking}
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
