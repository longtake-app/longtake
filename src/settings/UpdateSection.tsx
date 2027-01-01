import { Choice } from '../components/Choice'
import { useWords } from '../language/words'
import { PanelSection } from '../panels/PanelSection'
import { programStore } from './programStore'
import { ProgramRow } from './ProgramRow'
import { changeSettings, settingsStore } from './settingsStore'
import styles from './SettingsPanel.module.css'

const modes = {
  off: { checksUpdates: false, updatesProgramItself: false },
  notify: { checksUpdates: true, updatesProgramItself: false },
  automatic: { checksUpdates: true, updatesProgramItself: true },
} as const
type Mode = keyof typeof modes

export function UpdateSection() {
  const { say } = useWords()
  const renewsItself = programStore.use((program) => program.renewsItself)
  return (
    <PanelSection title={say('updates.title')}>
      <UpdateMode />
      {renewsItself && <ProgramRow />}
    </PanelSection>
  )
}

/** One question instead of several switches: how much of it somebody wants to hear. */
export function UpdateMode() {
  const { say } = useWords()
  const renewsItself = programStore.use((program) => program.renewsItself)
  const checks = settingsStore.use((settings) => settings.checksUpdates)
  const isAutomatic = settingsStore.use((settings) => settings.updatesProgramItself)
  const offered = (Object.keys(modes) as Mode[]).filter(
    (mode) => renewsItself || mode !== 'automatic',
  )
  const mode: Mode = isAutomatic && renewsItself ? 'automatic' : checks ? 'notify' : 'off'
  return (
    <>
      <Choice
        label={say('updates.title')}
        options={offered.map((value) => ({ value, text: say(`updates.mode.${value}`) }))}
        chosen={mode}
        onChoose={(value) => void changeSettings(modes[value])}
      />
      <p className={styles.hint}>{say(`updates.modeHint.${mode}`)}</p>
    </>
  )
}
