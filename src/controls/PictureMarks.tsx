import { useMemo } from 'react'

import { Tooltip } from '../components/Tooltip'
import { engineStore } from '../engine/engineStore'
import { pictureFacts, type PictureFact } from '../engine/pictureFacts'
import { soundName } from '../engine/soundFacts'
import { chosenAudio } from '../engine/tracks'
import { useWords, type Say } from '../language/words'
import { settingsStore } from '../settings/settingsStore'
import { togglePanel } from '../window/viewStore'
import styles from './ControlDock.module.css'

function textOf(fact: PictureFact, say: Say): string {
  if (fact.kind === 'size') return fact.name
  return say(`picture.${fact.kind}`)
}

/** What the picture is made of, in a word or two. A press tells more. */
export function PictureMarks() {
  const { say } = useWords()
  const video = engineStore.use((engine) => engine.video)
  const shaders = engineStore.use((engine) => engine.shaders)
  const filters = engineStore.use((engine) => engine.filters)
  const areShown = settingsStore.use((settings) => settings.showsPictureFacts)
  const facts = useMemo(() => pictureFacts({ video, shaders, filters }), [video, shaders, filters])
  const sound = engineStore.use((engine) => soundName(chosenAudio(engine.tracks)))
  if (!areShown || (facts.length === 0 && !sound)) return null
  return (
    <Tooltip text={say('control.picture')}>
      <button
        type="button"
        className={styles.marks}
        aria-label={say('control.picture')}
        onClick={() => togglePanel('picture')}
      >
        {facts.map((fact) => (
          <span key={fact.kind} data-kind={fact.kind}>
            {textOf(fact, say)}
          </span>
        ))}
        {sound && <span data-kind="sound">{sound}</span>}
      </button>
    </Tooltip>
  )
}
