import { FileArchive, FolderPlus, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'

import { shell } from '../bridge/shell'
import { Button } from '../components/Button'
import { Choice } from '../components/Choice'
import { useWords } from '../language/words'
import { ExtensionCard } from './ExtensionCard'
import {
  extensionStore,
  inspectExtension,
  readExtensions,
  restartForScripts,
} from './extensionStore'
import type { ExtensionKind } from './extensionTypes'
import styles from './ExtensionsPanel.module.css'
import { InstallDialog, type Candidate } from './InstallDialog'

const filters = ['all', 'panel', 'effect', 'script'] as const
const PACKED_ENDINGS = ['zip', 'reelight']

export function ExtensionsPanel() {
  const { say } = useWords()
  const [filter, setFilter] = useState<'all' | ExtensionKind>('all')
  const extensions = extensionStore.use((store) => store.extensions)
  const needsRestart = extensionStore.use((store) => store.needsRestart)
  const shown = extensions.filter((each) => filter === 'all' || each.kind === filter)
  useEffect(() => void readExtensions(), [])
  return (
    <div className={styles.panel}>
      <Choice
        label={say('control.extensions')}
        options={filters.map((value) => ({ value, text: say(`extensions.${value}`) }))}
        chosen={filter}
        onChoose={setFilter}
      />
      {needsRestart && (
        <div className={styles.restart}>
          <span>{say('extensions.restart')}</span>
          <Button icon={RefreshCw} onPress={() => void restartForScripts()}>
            {say('extensions.restartNow')}
          </Button>
        </div>
      )}
      {shown.map((extension) => (
        <ExtensionCard key={extension.identifier} extension={extension} />
      ))}
      {shown.length === 0 && <p className={styles.none}>{say('extensions.none')}</p>}
      <AddButtons />
    </div>
  )
}

function AddButtons() {
  const { say } = useWords()
  const [candidate, setCandidate] = useState<Candidate | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  async function choose(folder: boolean) {
    setProblem(null)
    const [source] = await shell().chooseFiles({
      title: say('extensions.add'),
      name: say('extensions.file'),
      endings: PACKED_ENDINGS,
      folder,
    })
    if (!source) return
    try {
      setCandidate({ source, manifest: await inspectExtension(source) })
    } catch (reason) {
      setProblem(String(reason))
    }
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
      {problem && <p>{`${say('extensions.failed')}: ${problem}`}</p>}
      {candidate && (
        <InstallDialog
          key={candidate.source}
          candidate={candidate}
          onClose={() => setCandidate(null)}
        />
      )}
    </section>
  )
}
