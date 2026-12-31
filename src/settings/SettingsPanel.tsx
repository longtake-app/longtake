import { Keyboard } from 'lucide-react'
import type { ReactNode } from 'react'

import { shell } from '../bridge/shell'
import { Button } from '../components/Button'
import { Choice } from '../components/Choice'
import { useWords } from '../language/words'
import { useKept } from '../panels/panelMemory'
import { PanelViews } from '../panels/PanelPage'
import { PanelRow, PanelSection } from '../panels/PanelSection'
import { viewStore } from '../window/viewStore'
import { DefaultPlayer } from './DefaultPlayer'
import { LanguageChoice } from './LanguageChoice'
import { Licences } from './Licences'
import { programStore, readProgramFacts } from './programStore'
import { UpdateSection } from './UpdateSection'
import { SettingSwitch } from './SettingSwitch'
import { changeSettings, settingsStore } from './settingsStore'
import styles from './SettingsPanel.module.css'
import { AccentChoice, ThemeChoice } from './ThemeChoice'

const SKIP_CHOICES = [5, 10, 15, 30]
const introductions = ['button', 'automatic', 'off'] as const
const panelBackgrounds = ['solid', 'clear', 'frosted'] as const
const motions = ['automatic', 'full', 'reduced'] as const

const views = ['watching', 'look', 'system'] as const

export function SettingsPanel() {
  const { say } = useWords()
  const [view, setView] = useKept<(typeof views)[number]>('settings', 'watching')
  return (
    <PanelViews
      name="settings"
      view={view}
      views={views}
      top={
        <Choice
          label={say('settings.views')}
          options={views.map((value) => ({ value, text: say(`settings.view.${value}`) }))}
          chosen={view}
          onChoose={setView}
        />
      }
    >
      {view === 'watching' && <WatchingSection />}
      {view === 'look' && <LookSection />}
      {view === 'system' && (
        <>
          <DefaultPlayer />
          <UpdateSection />
          <EngineSection />
        </>
      )}
    </PanelViews>
  )
}

function Block({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className={styles.block}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </div>
  )
}

function WatchingSection() {
  const { say } = useWords()
  const introduction = settingsStore.use((settings) => settings.introduction)
  const skipSeconds = settingsStore.use((settings) => settings.skipSeconds)
  return (
    <PanelSection title={say('settings.watching')}>
      <SettingSwitch name="resumes" label="settings.resumes" />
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
    </PanelSection>
  )
}

function LookSection() {
  const { say } = useWords()
  const panelBackground = settingsStore.use((settings) => settings.panelBackground)
  const motion = settingsStore.use((settings) => settings.motion)
  return (
    <PanelSection title={say('settings.look')}>
      <Block label={say('settings.theme')}>
        <ThemeChoice />
      </Block>
      <Block label={say('settings.accent')}>
        <AccentChoice />
      </Block>
      <Block label={say('settings.language')}>
        <LanguageChoice />
      </Block>
      <Block label={say('settings.panelBackground')} hint={say('settings.panelBackgroundHint')}>
        <Choice
          label={say('settings.panelBackground')}
          options={panelBackgrounds.map((value) => ({
            value,
            text: say(`settings.panelBackground.${value}`),
          }))}
          chosen={panelBackground}
          onChoose={(value) => void changeSettings({ panelBackground: value })}
        />
      </Block>
      <Block label={say('settings.motion')}>
        <Choice
          label={say('settings.motion')}
          options={motions.map((value) => ({ value, text: say(`settings.motion.${value}`) }))}
          chosen={motion}
          onChoose={(value) => void changeSettings({ motion: value })}
        />
      </Block>
      <SettingSwitch name="showsPreview" label="settings.preview" />
      <SettingSwitch name="showsPictureFacts" label="settings.pictureFacts" />
      <Button icon={Keyboard} onPress={() => viewStore.change({ showsShortcuts: true })}>
        {say('shortcuts.title')}
      </Button>
    </PanelSection>
  )
}

export async function chooseEngine(title: string): Promise<void> {
  const [enginePath] = await shell().chooseFiles({ title, name: 'mpv', endings: ['exe'] })
  if (!enginePath) return
  await changeSettings({ enginePath })
  await readProgramFacts()
}

function EngineSection() {
  const { say } = useWords()
  const engine = programStore.use((program) => program.engine)
  const version = programStore.use((program) => program.version)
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
      <p className={styles.version}>{say('settings.version', { version })}</p>
      <Licences />
    </PanelSection>
  )
}
