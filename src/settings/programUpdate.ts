import { shell } from '../bridge/shell'
import { createStore } from '../state/createStore'

export interface ProgramUpdate {
  installed: string
  newest: string
  isNewer: boolean
}

interface ProgramUpdates {
  found: ProgramUpdate | null
  /** It is here and proven, and is put in when the window is closed. */
  isReady: boolean
  isWorking: boolean
  /** Of the download, between 0 and 1. Null while nobody can say. */
  share: number | null
  problem: string | null
}

const nothing: ProgramUpdates = {
  found: null,
  isReady: false,
  isWorking: false,
  share: null,
  problem: null,
}

export const programUpdateStore = createStore<ProgramUpdates>(nothing)

async function work(task: () => Promise<Partial<ProgramUpdates>>): Promise<void> {
  if (programUpdateStore.read().isWorking) return
  programUpdateStore.change({ isWorking: true, share: null, problem: null })
  try {
    programUpdateStore.change(await task())
  } catch (reason) {
    programUpdateStore.change({ problem: String(reason) })
  } finally {
    programUpdateStore.change({ isWorking: false })
  }
}

export function lookForProgram(): Promise<void> {
  return work(async () => ({ found: await shell().invoke<ProgramUpdate>('program_update_look') }))
}

export function fetchProgram(): Promise<void> {
  return work(async () => {
    await shell().invoke('program_update_fetch')
    return { isReady: true }
  })
}

export async function followProgramUpdate(): Promise<void> {
  await shell().listen<number>('program-update-progress', (share) =>
    programUpdateStore.change({ share }),
  )
}

export function restartIntoUpdate(): Promise<void> {
  return shell().invoke('program_update_restart')
}

/** Another channel has another newest version. What is ready stays: it was newer in any case. */
export function forgetWhatWasFound(): void {
  programUpdateStore.change({ found: null, problem: null })
}
