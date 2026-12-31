import { FilePlus } from 'lucide-react'

import interfaceConfiguration from '../../config/interface.json'
import { Button } from '../components/Button'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { audioTracks, chosenAudio, chosenSubtitles, subtitleTracks } from '../engine/tracks'
import { useWords } from '../language/words'
import { liftStore, ownPosition, placeSubtitles } from '../player/subtitleLift'
import { withSign } from '../text/numbers'
import { addSoundFiles, addSubtitleFiles } from '../window/openFiles'
import { PanelSection } from './PanelSection'
import { Stepper } from './Stepper'
import { TrackList } from './TrackList'

const { delayStepSeconds, subtitleScaleStep, subtitlePositionStep } = interfaceConfiguration
const [smallest, largest] = interfaceConfiguration.subtitleScaleLimits

export function TracksPanel() {
  return (
    <>
      <SubtitleSection />
      <SecondSubtitleSection />
      <SoundSection />
    </>
  )
}

function SubtitleSection() {
  const { say } = useWords()
  const tracks = engineStore.use((engine) => engine.tracks)
  const delay = engineStore.use((engine) => engine.subtitleDelay)
  const scale = engineStore.use((engine) => engine.subtitleScale)
  const position = engineStore.use((engine) => engine.subtitlePosition)
  const lift = liftStore.use((store) => store.lift)
  const chosen = chosenSubtitles(tracks)
  const seconds = (value: number) => say('settings.seconds', { seconds: withSign(value) })
  return (
    <PanelSection title={say('tracks.subtitles')}>
      <TrackList
        tracks={subtitleTracks(tracks)}
        chosen={chosen?.id ?? null}
        onChoose={(track) => void playback.chooseSubtitles(track)}
        canBeOff
      />
      {chosen && (
        <>
          <Stepper
            label={say('tracks.delay')}
            value={delay}
            step={delayStepSeconds}
            usual={0}
            show={seconds}
            onChange={(value) => void playback.setSubtitleDelay(value)}
          />
          <Stepper
            label={say('tracks.size')}
            value={scale}
            step={subtitleScaleStep}
            usual={1}
            lowest={smallest}
            highest={largest}
            show={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => void playback.setSubtitleScale(value)}
          />
          <Stepper
            label={say('tracks.height')}
            value={100 - ownPosition(position, lift)}
            step={subtitlePositionStep}
            usual={0}
            lowest={0}
            highest={100}
            show={(value) => `${Math.round(value)}%`}
            onChange={(value) => placeSubtitles(100 - value)}
          />
        </>
      )}
      <Button icon={FilePlus} onPress={() => void addSubtitleFiles()}>
        {say('tracks.addSubtitles')}
      </Button>
    </PanelSection>
  )
}

/** For learning a language: another one above the film while the first stays below. */
function SecondSubtitleSection() {
  const { say } = useWords()
  const tracks = engineStore.use((engine) => engine.tracks)
  const first = chosenSubtitles(tracks)
  const others = subtitleTracks(tracks).filter((track) => track.id !== first?.id)
  if (!first || others.length === 0) return null
  return (
    <PanelSection title={say('tracks.second')}>
      <TrackList
        tracks={others}
        chosen={chosenSubtitles(tracks, 1)?.id ?? null}
        onChoose={(track) => void playback.chooseSecondSubtitles(track)}
        canBeOff
      />
    </PanelSection>
  )
}

function SoundSection() {
  const { say } = useWords()
  const tracks = engineStore.use((engine) => engine.tracks)
  const delay = engineStore.use((engine) => engine.audioDelay)
  return (
    <PanelSection title={say('tracks.sound')}>
      <TrackList
        tracks={audioTracks(tracks)}
        chosen={chosenAudio(tracks)?.id ?? null}
        onChoose={(track) => void playback.chooseAudio(track)}
      />
      <Stepper
        label={say('tracks.delay')}
        value={delay}
        step={delayStepSeconds}
        usual={0}
        show={(value) => say('settings.seconds', { seconds: withSign(value) })}
        onChange={(value) => void playback.setAudioDelay(value)}
      />
      <Button icon={FilePlus} onPress={() => void addSoundFiles()}>
        {say('tracks.addSound')}
      </Button>
    </PanelSection>
  )
}
