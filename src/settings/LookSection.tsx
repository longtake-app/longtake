import { Choice } from '../components/Choice'
import { useWords } from '../language/words'
import { PanelSection } from '../panels/PanelSection'
import { Block } from './Block'
import { changeSettings, settingsStore } from './settingsStore'
import { AccentChoice, ThemeChoice } from './ThemeChoice'

const panelBackgrounds = ['solid', 'clear', 'frosted'] as const
const motions = ['automatic', 'full', 'reduced'] as const

export function LookSection() {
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
    </PanelSection>
  )
}
