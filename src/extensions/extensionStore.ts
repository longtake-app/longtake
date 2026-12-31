import { shell } from '../bridge/shell'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { createStore } from '../state/createStore'
import { closePanel, EXTENSION_PANEL, viewStore } from '../window/viewStore'
import type { Extension, ExtensionManifest } from './extensionTypes'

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

export function inspectExtension(source: string): Promise<ExtensionManifest> {
  return shell().invoke('extension_inspect', { source })
}

/** What a person puts in is wanted now, so it is switched on at once. */
export async function installExtension(source: string, identifier: string): Promise<void> {
  const extensions = await shell().invoke<Extension[]>('extension_install', { source })
  extensionStore.change({ extensions })
  const added = extensions.find((each) => each.identifier === identifier)
  if (added) await setExtensionEnabled(added, true)
}

export async function removeExtension(extension: Extension): Promise<void> {
  if (extension.isEnabled) await setExtensionEnabled(extension, false)
  const { identifier } = extension
  const extensions = await shell().invoke<Extension[]>('extension_remove', { identifier })
  extensionStore.change({ extensions })
}

export function showExtensionFolder({ identifier }: Extension): Promise<void> {
  return shell().invoke('extension_show_folder', { identifier })
}

export async function restartForScripts(): Promise<void> {
  extensionStore.change({ needsRestart: false })
  await playback.openAgain()
}
