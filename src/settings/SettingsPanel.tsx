import { useState } from 'react'

import { Choice } from '../components/Choice'
import { SearchField } from '../components/SearchField'
import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { useKept } from '../panels/panelMemory'
import { PanelViews } from '../panels/PanelPage'
import { AdvancedSection } from './AdvancedSection'
import { FoundSettings } from './FoundSettings'
import { LookSection } from './LookSection'
import { PreferredLanguages } from './PreferredLanguages'
import styles from './SettingsPanel.module.css'
import { SystemSection } from './SystemSection'
import { WatchingSection } from './WatchingSection'

const views = ['watching', 'look', 'system', 'advanced'] as const
const FOUND = 'found'
type View = (typeof views)[number]

export function SettingsPanel() {
  const { say } = useWords()
  const [view, setView] = useKept<View>('settings', 'watching')
  const [text, setText] = useState('')
  const isSearching = text.trim() !== ''
  const choice = (
    <Choice
      label={say('settings.views')}
      options={views.map((value) => ({ value, text: say(`settings.view.${value}`) }))}
      chosen={view}
      onChoose={setView}
    />
  )
  return (
    <PanelViews
      name="settings"
      view={isSearching ? FOUND : view}
      views={[...views, FOUND]}
      top={
        <div className={styles.top}>
          <SearchField label={say('settings.search')} text={text} onChange={setText} />
          <Fold>{!isSearching && choice}</Fold>
        </div>
      }
    >
      {isSearching ? (
        <FoundSettings
          text={text}
          onLeave={(next) => {
            setText('')
            if (next) setView(next as View)
          }}
        />
      ) : (
        <>
          {view === 'watching' && (
            <>
              <WatchingSection />
              <PreferredLanguages />
            </>
          )}
          {view === 'look' && <LookSection />}
          {view === 'system' && <SystemSection />}
          {view === 'advanced' && <AdvancedSection />}
        </>
      )}
    </PanelViews>
  )
}
