import { engineStore } from '../engine/engineStore'
import { codecName, isLossless } from '../engine/codecs'
import type { Track } from '../engine/engineTypes'
import { colourBits, isHdr, pictureFacts } from '../engine/pictureFacts'
import { bitRateName, channelName, sampleRateName } from '../engine/soundFacts'
import { chosenAudio, chosenVideo } from '../engine/tracks'
import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { rounded } from '../text/numbers'
import { FoldedSection } from './FoldedSection'
import { PanelSection } from './PanelSection'
import styles from './PictureFacts.module.css'

const NOTHING = '–'
const joined = (parts: unknown[]) => parts.filter(Boolean).join(' · ') || NOTHING

const size = (parameters: { w?: number; h?: number } | null) =>
  parameters?.w && parameters.h ? `${parameters.w} × ${parameters.h}` : '–'

/** Most come for what can be changed below: of the facts they see what matters in one row. */
export function FoldedFacts() {
  const { say } = useWords()
  const video = engineStore.use((engine) => engine.video)
  const track = engineStore.use((engine) => chosenVideo(engine.tracks))
  const sound = engineStore.use((engine) => chosenAudio(engine.tracks))
  const light = say(isHdr(video) ? 'picture.hdr' : 'picture.standard')
  const names = [size(video), track && codecName(track), light, sound && codecName(sound)]
  return (
    <FoldedSection name="facts" title={say('picture.now')} state={joined(names)}>
      <PictureFacts />
      <SoundFacts />
    </FoldedSection>
  )
}

/** How the film gets from the file to the screen. */
function PictureFacts() {
  const { say } = useWords()
  const video = engineStore.use((engine) => engine.video)
  const shown = engineStore.use((engine) => engine.screenSize)
  const shaders = engineStore.use((engine) => engine.shaders)
  const filters = engineStore.use((engine) => engine.filters)
  const decoder = engineStore.use((engine) => engine.hardwareDecoder)
  const frameRate = engineStore.use((engine) => engine.frameRate)
  const kinds = pictureFacts({ video, shaders, filters }).map((fact) => fact.kind)
  const light = kinds.includes('madeHdr')
    ? say('picture.madeHdr')
    : say(isHdr(video) ? 'picture.hdr' : 'picture.standard')
  const track = engineStore.use((engine) => chosenVideo(engine.tracks))
  const bitRate = engineStore.use((engine) => engine.videoBitRate)
  const bits = colourBits(video)
  const kind = [track && codecName(track), bits && say('picture.bits', { bits })]
  const facts = [
    [say('picture.size'), size(video)],
    [say('picture.kind'), joined(kind)],
    [say('picture.bitRate'), bitRateName(bitRate) ?? NOTHING],
    [say('picture.shown'), size(shown)],
    [say('picture.light'), light],
    [say('picture.frames'), frameRate ? String(rounded(frameRate, 3)) : '–'],
    [
      say('picture.decoder'),
      decoder ? say('picture.graphics', { name: decoder }) : say('picture.processor'),
    ],
  ]
  return <FactList facts={facts} />
}

/** The sound that is chosen, as it lies in the file. */
function SoundFacts() {
  const track = engineStore.use((engine) => chosenAudio(engine.tracks))
  return <Fold>{track && <FactsOfTrack track={track} />}</Fold>
}

function FactsOfTrack({ track }: { track: Track }) {
  const { say } = useWords()
  const sound = engineStore.use((engine) => engine.sound)
  const bitRate = engineStore.use((engine) => engine.soundBitRate)
  const isWhole = isLossless(track)
  const facts = [
    [say('sound.kind'), codecName(track) ?? NOTHING],
    [say('sound.quality'), say(isWhole ? 'sound.lossless' : 'sound.lossy')],
    [say('sound.channels'), channelName(track['demux-channel-count']) ?? NOTHING],
    [say('sound.sampleRate'), sampleRateName(sound) ?? NOTHING],
    [say('picture.bitRate'), bitRateName(bitRate) ?? NOTHING],
  ]
  return <Facts title={say('sound.now')} facts={facts} />
}

function Facts({ title, facts }: { title: string; facts: string[][] }) {
  return (
    <PanelSection title={title}>
      <FactList facts={facts} />
    </PanelSection>
  )
}

function FactList({ facts }: { facts: string[][] }) {
  return (
    <dl className={styles.facts}>
      {facts.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
