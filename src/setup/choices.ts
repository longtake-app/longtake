import configuration from '../../config/setup.json'
import { shell } from '../bridge/shell'
import { setupStore } from './setupStore'

const { shownKinds, movement } = configuration
const rest = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))

export const close = () => shell().window.close()
export const openPage = (name: 'source' | 'download') => shell().invoke('setup_open_page', { name })

export async function openProgram(): Promise<void> {
  await shell().invoke('setup_open_program')
  await close()
}

export async function chooseFolder(title: string): Promise<void> {
  const [chosen] = await shell().chooseFiles({ title, name: '', endings: [], folder: true })
  if (!chosen) return
  setupStore.change({ folder: await shell().invoke<string>('setup_folder', { chosen }) })
}

export async function chooseEngine(title: string): Promise<void> {
  const [enginePath] = await shell().chooseFiles({ title, name: 'mpv', endings: ['exe'] })
  if (enginePath?.toLowerCase().endsWith('mpv.exe')) setupStore.change({ enginePath })
}

interface FileKindOwner {
  ending: string
  isOurs: boolean
}

/** Windows lets only the person choose: its page opens, and here is seen what they chose. */
export async function chooseDefault(): Promise<void> {
  await shell().invoke('setup_offer_default')
  setupStore.change({ end: 'choosing' })
  while (setupStore.read().end === 'choosing') {
    const kinds = await shell().invoke<FileKindOwner[]>('default_player_read')
    const ours = kinds.filter(({ isOurs }) => isOurs).map(({ ending }) => ending)
    const ownKinds = shownKinds.filter((ending) => ours.includes(ending))
    if (ownKinds.length !== setupStore.read().ownKinds.length) setupStore.change({ ownKinds })
    if (ownKinds.length === shownKinds.length) setupStore.change({ end: 'chosen' })
    await rest(movement.lookForChoiceMilliseconds)
  }
}
