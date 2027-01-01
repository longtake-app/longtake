import { RotateCcw } from 'lucide-react'
import { useEffect } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { Button } from '../components/Button'
import { Choice } from '../components/Choice'
import { Slider } from '../components/Slider'
import { Switch } from '../components/Switch'
import { changeRule } from '../effects/effectRules'
import { RuleFields } from '../effects/RuleFields'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { useWords, type WordName } from '../language/words'
import { Fold } from '../movement/Fold'
import { changeSettings, settingsStore } from '../settings/settingsStore'
import {
  ANIME,
  animeStore,
  chooseAnimePreset,
  currentPreset,
  findAnimePresets,
  type AnimePreset,
} from './animePresets'
import { PanelRow, PanelSection } from './PanelSection'
import { PictureFacts, SoundFacts } from './PictureFacts'

const adjustments = ['brightness', 'contrast', 'saturation'] as const
const OFF = 'off'

export function PicturePanel() {
  return (
    <>
      <PictureFacts />
      <SoundFacts />
      <AnimeSection />
      <ShapeSection />
      <AdjustmentSection />
    </>
  )
}

function AnimeSection() {
  const { say } = useWords()
  const presets = animeStore.use((store) => store.presets)
  const shaders = engineStore.use((engine) => engine.shaders)
  const animePreset = settingsStore.use((settings) => settings.animePreset)
  const current = currentPreset(presets, shaders)
  const usual = current ?? presets[0]?.identifier ?? null
  useEffect(() => void findAnimePresets(), [])
  function choose(value: string) {
    void chooseAnimePreset(presets.find(({ identifier }) => identifier === value) ?? null)
    // What comes by itself is the one that was chosen last. Off is meant for this film only.
    if (animePreset !== null && value !== OFF) void changeSettings({ animePreset: value })
  }
  const options = [OFF, ...presets.map((preset) => preset.identifier)].map((value) => ({
    value,
    text: say(`picture.anime.${value}` as WordName),
  }))
  return (
    <Fold>
      {presets.length > 0 && (
        <PanelSection title={say('picture.anime')} hint={say('picture.animeHint')}>
          <Choice
            label={say('picture.anime')}
            options={options}
            chosen={current ?? OFF}
            onChoose={choose}
          />
          <PanelRow label={say('rules.automatic')} hint={say('rules.automaticHint')}>
            <Switch
              label={say('rules.automatic')}
              isOn={animePreset !== null}
              onChange={(isOn) => void setAutomatic(isOn ? usual : null)}
            />
          </PanelRow>
          <Fold>{animePreset !== null && <RuleFields name={ANIME} />}</Fold>
        </PanelSection>
      )}
    </Fold>
  )
}

/** A film that is large already or HDR has nothing to gain: those limits stand from the start. */
async function setAutomatic(animePreset: AnimePreset['identifier'] | null): Promise<void> {
  const isFirst = settingsStore.read().effectRules[ANIME] === undefined
  const highestLines = interfaceConfiguration.effectRules.highestLines.at(-1)!
  if (animePreset && isFirst) await changeRule(ANIME, { highestLines, skipsHdr: true })
  await changeSettings({ animePreset })
}

function ShapeSection() {
  const { say } = useWords()
  const aspect = engineStore.use((engine) => engine.aspect)
  const fillsScreen = engineStore.use((engine) => engine.fillsScreen > 0)
  const [own] = interfaceConfiguration.aspects
  const options = interfaceConfiguration.aspects.map((value) => ({
    value,
    text: value === own ? say('picture.shape.own') : value,
  }))
  const isKnown = interfaceConfiguration.aspects.find((value) => ratioOf(value) === ratioOf(aspect))
  return (
    <PanelSection title={say('picture.shape')}>
      <Choice
        label={say('picture.shape')}
        options={options}
        chosen={isKnown ?? own!}
        onChoose={(value) => void playback.setAspect(value)}
      />
      <PanelRow label={say('picture.fill')} hint={say('picture.fillHint')}>
        <Switch
          label={say('picture.fill')}
          isOn={fillsScreen}
          onChange={(isOn) => void playback.fillScreen(isOn)}
        />
      </PanelRow>
    </PanelSection>
  )
}

/** mpv tells "16:9" back as 1.777778. Anything below nothing means the film's own shape. */
function ratioOf(aspect: string): string {
  const [width, height = 1] = aspect.split(':').map(Number)
  const ratio = (width ?? 0) / height
  return ratio > 0 ? ratio.toFixed(2) : 'own'
}

function AdjustmentSection() {
  const { say } = useWords()
  const values = {
    brightness: engineStore.use((engine) => engine.brightness),
    contrast: engineStore.use((engine) => engine.contrast),
    saturation: engineStore.use((engine) => engine.saturation),
  }
  const isChanged = adjustments.some((name) => values[name] !== 0)

  function reset() {
    for (const name of adjustments) void playback.setPicture(name, 0)
  }

  return (
    <PanelSection title={say('picture.adjust')}>
      {adjustments.map((name) => (
        <PanelRow key={name} label={say(`picture.${name}`)}>
          <div style={{ width: 200 }}>
            <Slider
              label={say(`picture.${name}`)}
              value={values[name]}
              lowest={-50}
              highest={50}
              step={1}
              origin={0}
              onChange={(value) => void playback.setPicture(name, value)}
            />
          </div>
        </PanelRow>
      ))}
      <Button icon={RotateCcw} look="quiet" isDisabled={!isChanged} onPress={reset}>
        {say('picture.reset')}
      </Button>
    </PanelSection>
  )
}
