import { useEffect, useState } from 'react'

import { Choice } from '../components/Choice'
import { useWords } from '../language/words'
import { DiscoverExtensions } from './DiscoverExtensions'
import { readCatalogue, sourceStore } from './extensionSources'
import { readExtensions } from './extensionStore'
import styles from './ExtensionsPanel.module.css'
import { InstallDialog } from './InstallDialog'
import { YourExtensions } from './YourExtensions'

const views = ['yours', 'discover'] as const

export function ExtensionsPanel() {
  const { say } = useWords()
  const [view, setView] = useState<(typeof views)[number]>('yours')
  const candidate = sourceStore.use((sources) => sources.candidate)
  const problem = sourceStore.use((sources) => sources.problem)
  useEffect(() => {
    sourceStore.change({ problem: null })
    void readExtensions()
    void readCatalogue()
  }, [])
  return (
    <div className={styles.panel}>
      <Choice
        label={say('control.extensions')}
        options={views.map((value) => ({ value, text: say(`extensions.${value}`) }))}
        chosen={view}
        onChoose={setView}
      />
      {problem && (
        <p className={styles.problem} role="alert">
          {`${say('extensions.failed')}: ${problem}`}
        </p>
      )}
      {view === 'yours' ? <YourExtensions /> : <DiscoverExtensions />}
      {candidate && <InstallDialog candidate={candidate} />}
    </div>
  )
}
