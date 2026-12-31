import { shell } from '../bridge/shell'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { createStore } from '../state/createStore'
import { closePanel, EXTENSION_PANEL, viewStore } from '../window/viewStore'
import { forgetUpdate } from './extensionSources'
import type { Extension } from './extensionTypes'

interface Extensions {
  extensions: Extension[]
  /** A script was switched while a film plays, and mpv loads scripts only when it starts. */
  needsRestart: boolean
}

export const extensionStore = createStore<Extensions>({ extensions: [], needsRestart: false })

export async function readExtensions(): Promise<void> {
  extensionStore.change({ extensions: await shell().invoke<Extension[]>('extensions_list') })
}

function applyNow({ kind, folder, files }: Extension, isEnabled: boolean) {
  if (!engineStore.read().isRunning) return
  if (kind === 'script') extensionStore.change({ needsRestart: true })
  if (kind === 'effect') {
    const change = isEnabled ? playback.addShader : playback.removeShader
    for (const file of files) void change(`${folder}\\${file}`)
  }
}

export async function setExtensionEnabled(extension: Extension, isEnabled: boolean): Promise<void> {
  const { identifier } = extension
  const extensions = await shell().invoke<Extension[]>('extension_set_enabled', {
    identifier,
    isEnabled,
  })
  extensionStore.change({ extensions })
  applyNow(extension, isEnabled)
  if (!isEnabled && viewStore.read().panel === `${EXTENSION_PANEL}${identifier}`) closePanel()
}

export async function setUpdatesItself(extension: Extension, updatesItself: boolean) {
  const { identifier } = extension
  const extensions = await shell().invoke<Extension[]>('extension_set_updates_itself', {
    identifier,
    updatesItself,
  })
  extensionStore.change({ extensions })
}

/** What is new is wanted now, so it is switched on at once. A newer version stays as it was. */
export async function installExtension(source: string, identifier: string): Promise<void> {
  const find = (all: Extension[]) => all.find((each) => each.identifier === identifier)
  const earlier = find(extensionStore.read().extensions)
  const extensions = await shell().invoke<Extension[]>('extension_install', { source })
  extensionStore.change({ extensions })
  forgetUpdate(identifier)
  const added = find(extensions)
  if (!earlier && added) return setExtensionEnabled(added, true)
  // mpv keeps what it read of a file for as long as it runs.
  const isInUse = earlier?.isEnabled && earlier.kind !== 'panel' && engineStore.read().isRunning
  if (isInUse) extensionStore.change({ needsRestart: true })
}

export async function removeExtension(extension: Extension): Promise<void> {
  if (extension.isEnabled) await setExtensionEnabled(extension, false)
  const { identifier } = extension
  const extensions = await shell().invoke<Extension[]>('extension_remove', { identifier })
  extensionStore.change({ extensions })
  forgetUpdate(identifier)
}

export function showExtensionFolder({ identifier }: Extension): Promise<void> {
  return shell().invoke('extension_show_folder', { identifier })
}

export async function restartForScripts(): Promise<void> {
  extensionStore.change({ needsRestart: false })
  await playback.openAgain()
}
