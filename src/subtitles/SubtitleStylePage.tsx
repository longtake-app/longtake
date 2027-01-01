import { ArrowLeft, RotateCcw } from 'lucide-react'
import { useState } from 'react'

import configuration from '../../config/subtitle-style.json'
import { Button } from '../components/Button'
import { engineStore } from '../engine/engineStore'
import { ColourChoice } from '../components/ColourChoice'
import { Switch } from '../components/Switch'
import { useWords, type WordName } from '../language/words'
import { Fold } from '../movement/Fold'
import { PanelRow, PanelSection } from '../panels/PanelSection'
import { Stepper } from '../panels/Stepper'
import { settingsStore } from '../settings/settingsStore'
import { FontChoice } from './FontChoice'
import { SubtitlePreview } from './SubtitlePreview'
import previewStyles from './SubtitlePreview.module.css'
import type { SubtitleStyle } from './subtitleStyle'
import { changeStyle, forgetStyle, styleOf, styleStore } from './subtitleStyleStore'
import styles from './SubtitleStylePage.module.css'

const { colours, outlineColours, limits, presets } = configuration
type Measure = keyof typeof limits

const asPixels = (value: number) => String(value)
const asShare = (value: number) => `${Math.round(value * 100)}%`

/** Everything here is seen at once on the film itself. Where nobody speaks, a sample stands in. */
export function SubtitleStylePage({ onBack }: { onBack: () => void }) {
  const { say } = useWords()
  // Asked once: a sample that came and went with the lines would move the page below it.
  const [isSilent] = useState(() => engineStore.read().firstLines === 0)
  const first = styleStore.use((store) => store.first)
  const chosen = settingsStore.use((settings) => settings.subtitleStyle)
  if (!first) return null
  const style = styleOf(first, chosen)
  const measure = (name: Measure, label: WordName, show: (value: number) => string) => (
    <Stepper
      label={say(label)}
      value={style[name]}
      usual={styleOf(first, {})[name]}
      {...limits[name]}
      show={show}
      onChange={(value) => changeStyle({ [name]: value })}
    />
  )
  return (
    <>
      <button type="button" className={styles.back} onClick={onBack}>
        <ArrowLeft size={17} />
        {say('tracks.subtitles')}
      </button>
      <div className={previewStyles.within} data-silent={isSilent}>
        <SubtitlePreview style={style} />
      </div>
      <Presets style={style} />
      <PanelSection title={say('style.letters')}>
        <FontChoice chosen={style.font} onChoose={(font) => changeStyle({ font })} />
        {measure('scale', 'style.size', asShare)}
        <PanelRow label={say('style.bold')}>
          <Switch
            label={say('style.bold')}
            isOn={style.isBold}
            onChange={(isBold) => changeStyle({ isBold })}
          />
        </PanelRow>
        <ColourChoice
          label={say('style.colour')}
          colours={colours}
          chosen={style.colour}
          onChoose={(colour) => changeStyle({ colour })}
        />
      </PanelSection>
      <PanelSection title={say('style.edge')}>
        {measure('outlineSize', 'style.outline', asPixels)}
        <ColourChoice
          label={say('style.outlineColour')}
          colours={outlineColours}
          chosen={style.outlineColour}
          onChoose={(outlineColour) => changeStyle({ outlineColour })}
        />
        {measure('backOpacity', 'style.back', asShare)}
        {/* Below the one that makes it come and go, whose buttons stay under the pointer. */}
        <Fold>{style.backOpacity === 0 && measure('shadow', 'style.shadow', asPixels)}</Fold>
      </PanelSection>
      <PanelSection title={say('style.reach')}>
        <PanelRow label={say('style.overridesOwn')} hint={say('style.overridesOwnHint')}>
          <Switch
            label={say('style.overridesOwn')}
            isOn={style.overridesOwn}
            onChange={(overridesOwn) => changeStyle({ overridesOwn })}
          />
        </PanelRow>
      </PanelSection>
      <Button icon={RotateCcw} isDisabled={Object.keys(chosen).length === 0} onPress={forgetStyle}>
        {say('style.reset')}
      </Button>
    </>
  )
}

function Presets({ style }: { style: SubtitleStyle }) {
  const { say } = useWords()
  const isLike = (wanted: Partial<SubtitleStyle>) =>
    Object.entries(wanted).every(([name, value]) => style[name as keyof SubtitleStyle] === value)
  return (
    <div className={styles.presets} role="radiogroup" aria-label={say('style.presets')}>
      {presets.map(({ identifier, style: wanted }) => (
        <button
          key={identifier}
          type="button"
          role="radio"
          aria-checked={isLike(wanted)}
          onClick={() => changeStyle(wanted)}
        >
          {say(`style.preset.${identifier}` as WordName)}
        </button>
      ))}
    </div>
  )
}
