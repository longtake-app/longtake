import { useEffect } from 'react'

import { Choice } from '../components/Choice'
import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { useKept } from '../panels/panelMemory'
import { PanelViews } from '../panels/PanelPage'
import { DiscoverExtensions } from './DiscoverExtensions'
import { readCatalogue, sourceStore } from './extensionSources'
import { readExtensions } from './extensionStore'
import styles from './ExtensionsPanel.module.css'
import { InstallDialog } from './InstallDialog'
import { YourExtensions } from './YourExtensions'

const views = ['yours', 'discover'] as const

export function ExtensionsPanel() {
  const { say } = useWords()
  const [view, setView] = useKept<(typeof views)[number]>('extensions', 'yours')
  const candidate = sourceStore.use((sources) => sources.candidate)
  const problem = sourceStore.use((sources) => sources.problem)
  useEffect(() => {
    sourceStore.change({ problem: null })
    void readExtensions()
    void readCatalogue()
  }, [])
  return (
    <>
      <PanelViews
        name="extensions"
        view={view}
        views={views}
        top={
          <>
            <Choice
              label={say('control.extensions')}
              options={views.map((value) => ({ value, text: say(`extensions.${value}`) }))}
              chosen={view}
              onChoose={setView}
            />
            <Fold>
              {problem && (
                <p className={styles.problem} role="alert">
                  {`${say('extensions.failed')}: ${problem}`}
                </p>
              )}
            </Fold>
          </>
        }
      >
        <div className={styles.panel}>
          {view === 'yours' ? <YourExtensions /> : <DiscoverExtensions />}
        </div>
      </PanelViews>
      {candidate && <InstallDialog candidate={candidate} />}
    </>
  )
}
