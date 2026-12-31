import { useMemo } from 'react'

import { Tooltip } from '../components/Tooltip'
import { engineStore } from '../engine/engineStore'
import { pictureFacts, type PictureFact } from '../engine/pictureFacts'
import { soundName } from '../engine/soundFacts'
import { chosenAudio } from '../engine/tracks'
import { useWords, type Say } from '../language/words'
import { Fold, FoldingRows } from '../movement/Fold'
import { settingsStore } from '../settings/settingsStore'
import { togglePanel } from '../window/viewStore'
import styles from './ControlDock.module.css'

function textOf(fact: PictureFact, say: Say): string {
  if (fact.kind === 'size') return fact.name
  return say(`picture.${fact.kind}`)
}

/** The same as between the marks in ControlDock.module.css. */
const MARK_GAP = 5

/** What the picture is made of, in a word or two. A press tells more. */
export function PictureMarks() {
  const { say } = useWords()
  const video = engineStore.use((engine) => engine.video)
  const shaders = engineStore.use((engine) => engine.shaders)
  const filters = engineStore.use((engine) => engine.filters)
  const areShown = settingsStore.use((settings) => settings.showsPictureFacts)
  const facts = useMemo(() => pictureFacts({ video, shaders, filters }), [video, shaders, filters])
  const sound = engineStore.use((engine) => soundName(chosenAudio(engine.tracks)))
  const marks = [
    ...facts.map((fact) => ({ kind: fact.kind, text: textOf(fact, say) })),
    ...(sound ? [{ kind: 'sound', text: sound }] : []),
  ]
  return (
    <Fold way="across">
      {areShown && marks.length > 0 && (
        <Tooltip text={say('control.picture')}>
          <button
            type="button"
            className={styles.marks}
            aria-label={say('control.picture')}
            onClick={() => togglePanel('picture')}
          >
            <FoldingRows rows={marks} keyOf={({ kind }) => kind} way="across" gap={MARK_GAP}>
              {({ kind, text }) => <span data-kind={kind}>{text}</span>}
            </FoldingRows>
          </button>
        </Tooltip>
      )}
    </Fold>
  )
}
