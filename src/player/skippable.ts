import { ChevronsRight } from 'lucide-react'
import { useEffect } from 'react'

import { sectionAt, sectionsOf, type Section } from '../engine/chapters'
import { engineStore } from '../engine/engineStore'
import type { EngineState } from '../engine/engineTypes'
import { playback } from '../engine/playback'
import { tell } from '../feedback/feedbackStore'
import { say } from '../language/words'
import { settingsStore } from '../settings/settingsStore'
import { useNextFilm } from './nextFilm'

/** Shorter than this is no intro, and one that is nearly over needs no button. */
const SHORTEST_SECONDS = 10
const NEARLY_OVER_SECONDS = 3

/** A part that has a name for being skipped, while a button for it is wanted. */
export function useSkippable(): Section | null {
  const section = useNamedPart()
  const choice = settingsStore.use((settings) => settings.introduction)
  const end = section?.end
  useEffect(() => {
    if (choice !== 'automatic' || end === undefined) return
    void playback.seekTo(end)
    tell(say('feedback.skipped'), { icon: ChevronsRight })
  }, [choice, end])
  return choice === 'button' ? section : null
}

function useNamedPart(): Section | null {
  const chapters = engineStore.use((engine) => engine.chapters)
  const duration = engineStore.use((engine) => engine.duration)
  const position = engineStore.use((engine) => Math.floor(engine.position))
  return namedPart({ chapters, duration, position }, useNextFilm() !== null)
}

type Running = Pick<EngineState, 'chapters' | 'duration' | 'position'>

export function namedPart(engine: Running, hasNext: boolean): Section | null {
  const { chapters, duration, position } = engine
  const section = sectionAt(sectionsOf(chapters, duration), position)
  if (!section?.kind || section.end - section.start < SHORTEST_SECONDS) return null
  // To the end of the film and on to the next one: the card beside it already does that.
  if (hasNext && section.end >= Math.floor(duration)) return null
  return section.end - position > NEARLY_OVER_SECONDS ? section : null
}
