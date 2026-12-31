import { shell } from '../bridge/shell'
import { createStore } from '../state/createStore'
import { readProgramFacts } from './programStore'

export interface EngineUpdate {
  installed: string
  newest: string
  isNewer: boolean
  canInstall: boolean
}

interface EngineUpdates {
  found: EngineUpdate | null
  isWorking: boolean
  problem: string | null
}

export const engineUpdateStore = createStore<EngineUpdates>({
  found: null,
  isWorking: false,
  problem: null,
})

async function work(task: () => Promise<Partial<EngineUpdates>>): Promise<void> {
  if (engineUpdateStore.read().isWorking) return
  engineUpdateStore.change({ isWorking: true, problem: null })
  try {
    engineUpdateStore.change(await task())
  } catch (reason) {
    engineUpdateStore.change({ problem: String(reason) })
  } finally {
    engineUpdateStore.change({ isWorking: false })
  }
}

const look = async () => ({ found: await shell().invoke<EngineUpdate>('engine_update_look') })

export function lookForEngine(): Promise<void> {
  return work(look)
}

/** For a PC without mpv. The page goes on by itself once the program has found it. */
export function addEngine(): Promise<void> {
  return work(async () => {
    await shell().invoke('engine_add')
    await readProgramFacts()
    return {}
  })
}

/** Looked at again afterwards: what is said is what is there, not what was meant to happen. */
export function installEngine(): Promise<void> {
  return work(async () => {
    await shell().invoke('engine_update_install')
    await readProgramFacts()
    return look()
  })
}
