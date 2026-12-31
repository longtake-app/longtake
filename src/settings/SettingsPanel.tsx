import { Keyboard } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { shell } from '../bridge/shell'
import { Button } from '../components/Button'
import { Choice } from '../components/Choice'
import { Switch } from '../components/Switch'
import { useWords, type WordName } from '../language/words'
import { PanelRow, PanelSection } from '../panels/PanelSection'
import { viewStore } from '../window/viewStore'
import { DefaultPlayer } from './DefaultPlayer'
import { programStore, readProgramFacts } from './programStore'
import { changeSettings, settingsStore, type Settings } from './settingsStore'
import styles from './SettingsPanel.module.css'
import { AccentChoice, ThemeChoice } from './ThemeChoice'

const SKIP_CHOICES = [5, 10, 15, 30]
const introductions = ['button', 'automatic', 'off'] as const
const motions = ['automatic', 'full', 'reduced'] as const
const LANGUAGE_NAMES: Record<string, string> = { en: 'English', th: 'ไทย' }

type SwitchName = {
  [Name in keyof Settings]: Settings[Name] extends boolean ? Name : never
}[keyof Settings]

interface SettingSwitchProperties {
  name: SwitchName
  label: WordName
  hint?: WordName
}

function SettingSwitch({ name, label, hint }: SettingSwitchProperties) {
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

const views = ['watching', 'look', 'system'] as const

export function SettingsPanel() {
  const { say } = useWords()
  const [view, setView] = useState<(typeof views)[number]>('watching')
  return (
    <>
      <div className={styles.views}>
        <Choice
          label={say('settings.views')}
          options={views.map((value) => ({ value, text: say(`settings.view.${value}`) }))}
          chosen={view}
          onChoose={setView}
        />
      </div>
      {view === 'watching' && <WatchingSection />}
      {view === 'look' && <LookSection />}
      {view === 'system' && (
        <>
          <DefaultPlayer />
          <EngineSection />
        </>
      )}
    </>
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
  const language = settingsStore.use((settings) => settings.language)
  const motion = settingsStore.use((settings) => settings.motion)
  const languages = ['automatic', ...interfaceConfiguration.languages]
  return (
    <PanelSection title={say('settings.look')}>
      <Block label={say('settings.theme')}>
        <ThemeChoice />
      </Block>
      <Block label={say('settings.accent')}>
        <AccentChoice />
      </Block>
      <Block label={say('settings.language')}>
        <Choice
          label={say('settings.language')}
          options={languages.map((value) => ({
            value,
            text: LANGUAGE_NAMES[value] ?? say('settings.language.automatic'),
          }))}
          chosen={language}
          onChoose={(value) => void changeSettings({ language: value })}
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
    </PanelSection>
  )
}
