import type { PretendedEngine } from './pretendedEngine'

const STEPS = 24
/** Tests wait for nothing. */
const STEP_MILLISECONDS = import.meta.env.MODE === 'test' ? 0 : 110
const ANSWER_MILLISECONDS = import.meta.env.MODE === 'test' ? 0 : 1200

const rest = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))

/** An answer that takes as long as one from the network. */
export async function soon<Answer>(answer: () => Answer): Promise<Answer> {
  if (ANSWER_MILLISECONDS > 0) await rest(ANSWER_MILLISECONDS)
  return answer()
}

export async function pretendedDownload({ listeners }: PretendedEngine): Promise<void> {
  for (let step = 1; step <= STEPS; step += 1) {
    if (STEP_MILLISECONDS > 0) await rest(STEP_MILLISECONDS)
    listeners.get('program-update-progress')?.(step / STEPS)
  }
}
