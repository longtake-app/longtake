import { FilePlus, Type } from 'lucide-react'

import interfaceConfiguration from '../../config/interface.json'
import { Button } from '../components/Button'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import {
  audioTracks,
  chosenAudio,
  chosenSubtitles,
  describeTrack,
  subtitleTracks,
} from '../engine/tracks'
import { useWords } from '../language/words'
import { SubtitleSearch } from '../extensions/SubtitleSearch'
import { Fold } from '../movement/Fold'
import { liftStore, placeSubtitles } from '../player/subtitleLift'
import { SubtitleStylePage } from '../subtitles/SubtitleStylePage'
import { withSign } from '../text/numbers'
import { addSoundFiles, addSubtitleFiles } from '../window/openFiles'
import { FoldedSection } from './FoldedSection'
import { useKept } from './panelMemory'
import { PanelViews } from './PanelPage'
import { PanelSection } from './PanelSection'
import { Stepper } from './Stepper'
import { TrackList } from './TrackList'

const { delayStepSeconds, subtitlePositionStep } = interfaceConfiguration

const views = ['tracks', 'style'] as const

export function TracksPanel() {
  const [view, setView] = useKept<(typeof views)[number]>('tracks', 'tracks')
  return (
    <PanelViews name="tracks" view={view} views={views}>
      {view === 'style' ? (
        <SubtitleStylePage onBack={() => setView('tracks')} />
      ) : (
        <>
          <SubtitleSection onStyle={() => setView('style')} />
          <SecondSubtitleSection />
          <SoundSection />
        </>
      )}
    </PanelViews>
  )
}

function SubtitleSection({ onStyle }: { onStyle: () => void }) {
  const { say } = useWords()
  const tracks = engineStore.use((engine) => engine.tracks)
  const delay = engineStore.use((engine) => engine.subtitleDelay)
  const place = liftStore.use((store) => store.own)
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
      <Fold>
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
              label={say('tracks.height')}
              value={100 - place}
              step={subtitlePositionStep}
              usual={0}
              lowest={0}
              highest={100}
              show={(value) => `${Math.round(value)}%`}
              onChange={(value) => placeSubtitles(100 - value)}
            />
            <Button icon={Type} onPress={onStyle}>
              {say('style.title')}
            </Button>
          </>
        )}
      </Fold>
      <Button icon={FilePlus} onPress={() => void addSubtitleFiles()}>
        {say('tracks.addSubtitles')}
      </Button>
      <SubtitleSearch />
    </PanelSection>
  )
}

/** For learning a language: another one above the film while the first stays below. */
function SecondSubtitleSection() {
  const { say, language } = useWords()
  const tracks = engineStore.use((engine) => engine.tracks)
  const first = chosenSubtitles(tracks)
  const second = chosenSubtitles(tracks, 1)
  const state = second
    ? describeTrack(second, language, say('tracks.track')).main
    : say('tracks.off')
  const others = subtitleTracks(tracks).filter((track) => track.id !== first?.id)
  return (
    <Fold>
      {first && others.length > 0 && (
        <FoldedSection name="second" title={say('tracks.second')} state={state}>
          <TrackList
            tracks={others}
            chosen={second?.id ?? null}
            onChoose={(track) => void playback.chooseSecondSubtitles(track)}
            canBeOff
          />
        </FoldedSection>
      )}
    </Fold>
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
