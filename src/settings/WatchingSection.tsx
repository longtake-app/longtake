import { Choice } from '../components/Choice'
import { useWords } from '../language/words'
import { PanelSection } from '../panels/PanelSection'
import { Block } from './Block'
import { SettingSwitch } from './SettingSwitch'
import { changeSettings, settingsStore } from './settingsStore'
import { UnrecordedFolders } from './UnrecordedFolders'

const SKIP_CHOICES = [5, 10, 15, 30]
const introductions = ['button', 'automatic', 'off'] as const

/** What happens while somebody watches. */
export function WatchingSection() {
  const { say } = useWords()
  const introduction = settingsStore.use((settings) => settings.introduction)
  const skipSeconds = settingsStore.use((settings) => settings.skipSeconds)
  return (
    <PanelSection title={say('settings.watching')}>
      <SettingSwitch name="resumes" label="settings.resumes" />
      <UnrecordedFolders />
      <SettingSwitch name="fillsQueueFromFolder" label="settings.fillsQueue" />
      <SettingSwitch name="showsNextEpisode" label="settings.nextEpisode" />
      <Block label={say('settings.introduction')} hint={say('settings.introductionHint')}>
        <Choice
          label={say('settings.introduction')}
          options={introductions.map((value) => ({
            value,
            text: say(`settings.introduction.${value}`),
          }))}
          chosen={introduction}
          onChoose={(value) => void changeSettings({ introduction: value })}
        />
      </Block>
      <Block label={say('settings.skipSeconds')}>
        <Choice
          label={say('settings.skipSeconds')}
          options={SKIP_CHOICES.map((value) => ({
            value,
            text: say('settings.seconds', { seconds: value }),
          }))}
          chosen={skipSeconds}
          onChoose={(value) => void changeSettings({ skipSeconds: value })}
        />
      </Block>
      <SettingSwitch name="showsPreview" label="settings.preview" />
      <SettingSwitch name="showsPictureFacts" label="settings.pictureFacts" />
      <SettingSwitch name="showsTaskbarProgress" label="settings.taskbarProgress" />
    </PanelSection>
  )
}
