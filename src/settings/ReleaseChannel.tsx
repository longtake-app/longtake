import { Choice } from '../components/Choice'
import { useWords } from '../language/words'
import { PanelSection } from '../panels/PanelSection'
import { programStore } from './programStore'
import { forgetWhatWasFound } from './programUpdate'
import { changeSettings, settingsStore } from './settingsStore'
import styles from './SettingsPanel.module.css'

const channels = ['stable', 'beta'] as const

/** Only a copy that was installed can be renewed. */
export function ReleaseChannel() {
  const { say } = useWords()
  const renewsItself = programStore.use((program) => program.renewsItself)
  const channel = settingsStore.use((settings) => settings.updateChannel)
  if (!renewsItself) return null
  return (
    <PanelSection title={say('updates.channel')}>
      <Choice
        label={say('updates.channel')}
        options={channels.map((value) => ({ value, text: say(`updates.channel.${value}`) }))}
        chosen={channel}
        onChoose={(updateChannel) => {
          forgetWhatWasFound()
          void changeSettings({ updateChannel })
        }}
      />
      <p className={styles.hint}>{say('updates.channelHint')}</p>
    </PanelSection>
  )
}
