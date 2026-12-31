import { Switch } from '../components/Switch'
import { useWords, type WordName } from '../language/words'
import { PanelRow } from '../panels/PanelSection'
import { changeSettings, settingsStore, type Settings } from './settingsStore'

type SwitchName = {
  [Name in keyof Settings]: Settings[Name] extends boolean ? Name : never
}[keyof Settings]

interface SettingSwitchProperties {
  name: SwitchName
  label: WordName
  hint?: WordName
}

/** One setting that is on or off. */
export function SettingSwitch({ name, label, hint }: SettingSwitchProperties) {
  const { say } = useWords()
  const isOn = settingsStore.use((settings) => settings[name])
  return (
    <PanelRow label={say(label)} hint={hint && say(hint)}>
      <Switch
        label={say(label)}
        isOn={isOn}
        onChange={(value) => void changeSettings({ [name]: value })}
      />
    </PanelRow>
  )
}
