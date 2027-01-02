import { shell } from '../bridge/shell'
import { openPanel } from './viewStore'

/** The menu bar of a Mac has an entry for the settings. */
export async function followMenuBar(): Promise<void> {
  await shell().listen('settings-wanted', () => openPanel('settings'))
}
