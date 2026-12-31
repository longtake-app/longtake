import { createStore } from '../state/createStore'
import type { End, Failure, Kind, Progress, Question, SetupFacts, Stage } from './setupTypes'

export interface SetupState {
  facts: SetupFacts | null
  language: string
  /** Chosen here, so the program begins in it as well. */
  isLanguageChosen: boolean
  stage: Stage
  question: Question
  kind: Kind
  end: End
  failure: Failure | null
  folder: string
  enginePath: string | null
  wantsEngine: boolean
  wantsShortcut: boolean
  wantsDefault: boolean
  removesData: boolean
  progress: Progress | null
  isCancelling: boolean
  /** What the number says, between 0 and 1. */
  shown: number
  /** How much of the line of the logo is drawn, and whether the tile behind it is filled. */
  line: number
  isFilled: boolean
  /** The kinds of file that open in Longtake by now. */
  ownKinds: string[]
}

export const setupStore = createStore<SetupState>({
  facts: null,
  language: 'en',
  isLanguageChosen: false,
  stage: 'ready',
  question: 'fresh',
  kind: 'install',
  end: 'install',
  failure: null,
  folder: '',
  enginePath: null,
  wantsEngine: true,
  wantsShortcut: true,
  wantsDefault: false,
  removesData: false,
  progress: null,
  isCancelling: false,
  shown: 0,
  line: 0,
  isFilled: false,
  ownKinds: [],
})

const kinds: Record<SetupFacts['standing'], Kind> = {
  fresh: 'install',
  older: 'update',
  same: 'repair',
  newer: 'install',
}

/** Shows what this PC has. What was chosen on the page stays chosen. */
export function showQuestion(facts: SetupFacts): void {
  const question = facts.isUninstalling ? 'uninstall' : facts.standing
  const isThere = question !== 'fresh'
  setupStore.change({
    facts,
    question,
    kind: facts.isUninstalling ? 'uninstall' : kinds[facts.standing],
    stage: 'ready',
    failure: null,
    folder: setupStore.read().folder || facts.folder,
    progress: null,
    isCancelling: false,
    shown: 0,
    line: isThere ? 1 : 0,
    isFilled: isThere,
  })
}
