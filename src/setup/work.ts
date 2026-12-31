import configuration from '../../config/setup.json'
import { shell } from '../bridge/shell'
import { during, follow, leadLine } from './glide'
import { setupStore, showQuestion } from './setupStore'
import type { End, Failure, Outcome, Progress, SetupFacts, Wishes } from './setupTypes'
import { ownShare, shareOfWhole } from './shares'

const { wholeMilliseconds, undoMilliseconds } = configuration.movement
const RETURN_MILLISECONDS = 420
const REST_MILLISECONDS = 520
/** The last step to the whole is taken only when the installer has said that all is well. */
const NEARLY = 0.99
const rest = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))

type Answer = { outcome: Outcome } | { failure: Failure }

export async function readFacts(): Promise<SetupFacts> {
  const facts = await shell().invoke<SetupFacts>('setup_facts')
  showQuestion(facts)
  return facts
}

export const followProgress = () =>
  shell().listen<Progress>('setup-progress', (progress) => setupStore.change({ progress }))

export function addsEngine(): boolean {
  const { facts, kind, wantsEngine, enginePath } = setupStore.read()
  if (!facts || facts.hasEngine || enginePath || !facts.canAddEngine) return false
  return kind === 'install' && facts.standing === 'fresh' && wantsEngine
}

function wishes(closesRunning: boolean): Wishes {
  const state = setupStore.read()
  return {
    folder: state.folder,
    wantsShortcut: state.facts?.standing === 'fresh' && state.wantsShortcut,
    wantsEngine: addsEngine(),
    removesData: state.kind === 'uninstall' && state.removesData,
    closesRunning,
    language: state.isLanguageChosen ? state.language : null,
    enginePath: state.enginePath,
  }
}

function endOf(outcome: Outcome, addedEngine: boolean): End {
  const { kind, facts, enginePath, wantsDefault } = setupStore.read()
  if (kind !== 'install') return kind
  if (outcome === 'withoutEngine') return 'engineFailed'
  if (!addedEngine && !facts?.hasEngine && !enginePath) return 'withoutEngine'
  return wantsDefault ? 'asDefault' : 'install'
}

async function ask(order: Wishes): Promise<Answer> {
  try {
    return { outcome: await shell().invoke<Outcome>('setup_begin', { wishes: order }) }
  } catch (problem) {
    return { failure: problem as Failure }
  }
}

/** Does what the page asks for. What was open is closed only when somebody allowed it. */
export async function begin(closesRunning = false): Promise<void> {
  const order = wishes(closesRunning)
  const { kind, facts } = setupStore.read()
  const isRemoving = kind === 'uninstall'
  const wasThere = isRemoving || facts?.standing !== 'fresh'
  setupStore.change({
    stage: 'working',
    progress: null,
    isCancelling: false,
    shown: 0,
    isFilled: wasThere && !isRemoving,
  })
  if (wasThere && !isRemoving) await leadLine(0, RETURN_MILLISECONDS)

  let answer: Answer | null = null
  const asked = ask(order).then((given) => (answer = given))
  await followWork(order.wantsEngine, isRemoving, () => answer)
  // Until here it could be cancelled, so only now the installer may call it done.
  if (!setupStore.read().isCancelling) await shell().invoke('setup_keep')
  if (setupStore.read().isCancelling) await goBack(wasThere)
  const given = await asked
  if ('failure' in given) return tellFailure(given.failure, wasThere)
  if (given.outcome === 'cancelled') return finish(wasThere ? 'kept' : 'cancelled', wasThere)
  await finish(endOf(given.outcome, order.wantsEngine), !isRemoving)
}

function followWork(withEngine: boolean, isRemoving: boolean, answer: () => Answer | null) {
  return follow({
    milliseconds: withEngine ? wholeMilliseconds / ownShare : wholeMilliseconds,
    target: () => {
      const given = answer()
      const { progress } = setupStore.read()
      if ((given && 'outcome' in given) || progress?.step === 'finishing') return 1
      return progress ? Math.min(NEARLY, shareOfWhole(progress, withEngine)) : 0
    },
    isOver: (shown) => {
      const given = answer()
      const hasFailed = given !== null && 'failure' in given
      return shown === 1 || hasFailed || setupStore.read().isCancelling
    },
    draw: (shown) => setupStore.change({ shown, line: isRemoving ? 1 - shown : shown }),
  })
}

async function finish(end: End, isThere: boolean): Promise<void> {
  setupStore.change({ isFilled: isThere, line: isThere ? 1 : 0 })
  await rest(REST_MILLISECONDS)
  setupStore.change({ end, stage: 'end' })
}

/** The number falls, and the line goes to where it was before. */
async function goBack(wasThere: boolean): Promise<void> {
  const { shown } = setupStore.read()
  setupStore.change({ isFilled: wasThere })
  const number = during(undoMilliseconds, (share) => {
    setupStore.change({ shown: shown * (1 - share) ** 2 })
  })
  await Promise.all([number, leadLine(wasThere ? 1 : 0, undoMilliseconds)])
}

async function tellFailure(failure: Failure, wasThere: boolean): Promise<void> {
  const question = failure.kind === 'running' ? 'running' : 'failed'
  setupStore.change({ failure, question, stage: 'ready', isFilled: wasThere })
  await leadLine(wasThere ? 1 : 0, RETURN_MILLISECONDS)
}

export function cancel(): void {
  setupStore.change({ isCancelling: true })
  void shell().invoke('setup_cancel')
}
