import { DropList } from '../components/DropList'
import { Flag } from '../components/Flag'
import { regionOf } from '../engine/trackFacts'
import { allLanguages, currentLanguage, loadLanguage, useWords } from '../language/words'
import { changeSettings, settingsStore } from './settingsStore'

const AUTOMATIC = 'automatic'

async function choose(language: string) {
  // Read first, so that the page changes from one language to the other in one step.
  await loadLanguage(language === AUTOMATIC ? currentLanguage(AUTOMATIC) : language)
  await changeSettings({ language })
}

/** Every language under its own name: whoever looks for theirs may not read the present one. */
export function LanguageChoice() {
  const { say } = useWords()
  const chosen = settingsStore.use((settings) => settings.language)
  const options = Object.entries(allLanguages).map(([code, { name }]) => ({
    value: code,
    text: name,
    language: code,
    sign: <Flag region={regionOf(code)} code={code} />,
  }))
  return (
    <DropList
      label={say('settings.language')}
      options={[{ value: AUTOMATIC, text: say('settings.language.automatic') }, ...options]}
      chosen={chosen}
      onChoose={(code) => void choose(code)}
    />
  )
}
