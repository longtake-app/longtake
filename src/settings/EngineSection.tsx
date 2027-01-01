import { shell } from '../bridge/shell'
import { Button } from '../components/Button'
import { useWords } from '../language/words'
import { PanelRow, PanelSection } from '../panels/PanelSection'
import { EngineUpdates } from './EngineUpdates'
import { programStore, readProgramFacts } from './programStore'
import { SettingSwitch } from './SettingSwitch'
import { changeSettings } from './settingsStore'

export async function chooseEngine(title: string): Promise<void> {
  const [enginePath] = await shell().chooseFiles({ title, name: 'mpv', endings: ['exe'] })
  if (!enginePath) return
  await changeSettings({ enginePath })
  await readProgramFacts()
}

/** For those who know mpv. */
export function EngineSection() {
  const { say } = useWords()
  const engine = programStore.use((program) => program.engine)
  return (
    <PanelSection title={say('settings.engine')}>
      <PanelRow label={say('settings.enginePath')} hint={engine ?? say('settings.engineMissing')}>
        <Button onPress={() => void chooseEngine(say('welcome.chooseEngine'))}>
          {say('settings.change')}
        </Button>
      </PanelRow>
      <SettingSwitch
        name="usesPersonalConfiguration"
        label="settings.personalConfiguration"
        hint="settings.personalConfigurationHint"
      />
      <SettingSwitch name="personalKeysFirst" label="settings.personalKeys" />
      <SettingSwitch
        name="matchesHdrToScreen"
        label="settings.matchesHdr"
        hint="settings.matchesHdrHint"
      />
      <EngineUpdates />
    </PanelSection>
  )
}
