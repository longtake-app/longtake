import { engineStore } from '../engine/engineStore'
import { isHdr, pictureFacts } from '../engine/pictureFacts'
import { useWords } from '../language/words'
import { rounded } from '../text/numbers'
import { PanelSection } from './PanelSection'
import styles from './PictureFacts.module.css'

const size = (parameters: { w?: number; h?: number } | null) =>
  parameters?.w && parameters.h ? `${parameters.w} × ${parameters.h}` : '–'

/** How the film gets from the file to the screen. */
export function PictureFacts() {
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
  const facts = [
    [say('picture.size'), size(video)],
    [say('picture.shown'), size(shown)],
    [say('picture.light'), light],
    [say('picture.frames'), frameRate ? String(rounded(frameRate, 3)) : '–'],
    [
      say('picture.decoder'),
      decoder ? say('picture.graphics', { name: decoder }) : say('picture.processor'),
    ],
  ]
  return (
    <PanelSection title={say('picture.now')}>
      <dl className={styles.facts}>
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </PanelSection>
  )
}
