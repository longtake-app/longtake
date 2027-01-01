import { DropList } from '../components/DropList'
import { Flag } from '../components/Flag'
import { applyLanguages, plainLanguage } from '../engine/preferredLanguages'
import { regionOf } from '../engine/trackFacts'
import { languageName } from '../engine/tracks'
import { allLanguages, useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { PanelSection } from '../panels/PanelSection'
import { changeSettings, settingsStore } from './settingsStore'
import styles from './SettingsPanel.module.css'

const NONE = ''
const kinds = [
  { setting: 'audioLanguages', label: 'tracks.sound' },
  { setting: 'subtitleLanguages', label: 'tracks.subtitles' },
] as const
/** Films do not say in which country a language is spoken, so each is there once. */
const codes = [...new Set(Object.keys(allLanguages).map((code) => plainLanguage(code)!))]

/** Chosen once here instead of in every film. */
export function PreferredLanguages() {
  const { say } = useWords()
  return (
    <PanelSection title={say('settings.languages')} hint={say('settings.languagesHint')}>
      <LanguageOrders />
    </PanelSection>
  )
}

export function LanguageOrders() {
  return kinds.map((kind) => <LanguageOrder key={kind.setting} {...kind} />)
}

function LanguageOrder({ setting, label }: (typeof kinds)[number]) {
  const { say, language } = useWords()
  const [first = NONE, second = NONE] = settingsStore.use((settings) => settings[setting])
  const nameOf = (code: string) => languageName(code, language) ?? code
  const sorted = codes.toSorted((one, other) => nameOf(one).localeCompare(nameOf(other), language))
  const options = (without: string) => [
    { value: NONE, text: say('settings.noPreference') },
    ...sorted
      .filter((code) => code !== without)
      .map((code) => ({
        value: code,
        text: nameOf(code),
        sign: <Flag region={regionOf(code)} code={code} />,
      })),
  ]
  async function change(wanted: string[]) {
    await changeSettings({ [setting]: wanted.filter(Boolean) })
    await applyLanguages()
  }
  return (
    <div className={styles.block}>
      <span>{say(label)}</span>
      <DropList
        label={say(label)}
        options={options(NONE)}
        chosen={first}
        onChoose={(code) => void change(code && code !== second ? [code, second] : [code])}
      />
      <Fold>
        {first && (
          <div className={styles.second}>
            <small>{say('settings.fallback')}</small>
            <DropList
              label={say('settings.fallback')}
              options={options(first)}
              chosen={second}
              onChoose={(code) => void change([first, code])}
            />
          </div>
        )}
      </Fold>
    </div>
  )
}
