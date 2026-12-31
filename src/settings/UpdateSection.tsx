import { Download, RefreshCw } from 'lucide-react'

import { Button } from '../components/Button'
import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { PanelRow, PanelSection } from '../panels/PanelSection'
import { engineUpdateStore, installEngine, lookForEngine } from './engineUpdate'
import { ProgramUpdateRows } from './ProgramUpdateRows'
import { SettingSwitch } from './SettingSwitch'
import styles from './SettingsPanel.module.css'

export function UpdateSection() {
  const { say } = useWords()
  const found = engineUpdateStore.use((store) => store.found)
  return (
    <PanelSection title={say('updates.title')}>
      <SettingSwitch name="checksUpdates" label="updates.daily" hint="updates.dailyHint" />
      <ProgramUpdateRows />
      <EngineRow />
      <Fold>
        {found?.canInstall !== false && (
          <SettingSwitch
            name="updatesEngineItself"
            label="updates.engineItself"
            hint="updates.engineItselfHint"
          />
        )}
      </Fold>
    </PanelSection>
  )
}

function EngineRow() {
  const { say } = useWords()
  const { found, isWorking, problem } = engineUpdateStore.use((store) => store)
  const canUpdate = found?.isNewer && found.canInstall
  const news = found?.isNewer
    ? say('updates.engineNew', { version: found.newest })
    : found && say('updates.engineNewest')
  const byHand = found?.isNewer && !found.canInstall ? say('updates.engineByHand') : null
  const working = say(canUpdate ? 'updates.engineInstalling' : 'updates.checking')
  const usual = say(canUpdate ? 'updates.engineInstall' : 'updates.check')
  return (
    <>
      <PanelRow
        label={say('updates.engine', { version: found?.installed ?? '' })}
        hint={[news, byHand].filter(Boolean).join('. ') || undefined}
      >
        <Button
          icon={canUpdate ? Download : RefreshCw}
          isWorking={isWorking}
          hasFailed={problem !== null}
          onPress={() => void (canUpdate ? installEngine() : lookForEngine())}
        >
          {isWorking ? working : usual}
        </Button>
      </PanelRow>
      <Fold>
        {problem && (
          <p className={styles.problem} role="alert">
            {problem}
          </p>
        )}
      </Fold>
    </>
  )
}
