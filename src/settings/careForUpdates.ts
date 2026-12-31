import { RefreshCw } from 'lucide-react'

import interfaceConfiguration from '../../config/interface.json'
import { engineStore } from '../engine/engineStore'
import { checkUpdates, fetchUpdate, sourceStore } from '../extensions/extensionSources'
import { extensionStore, installExtension } from '../extensions/extensionStore'
import type { Extension, ExtensionManifest } from '../extensions/extensionTypes'
import { tell } from '../feedback/feedbackStore'
import { chooseWords, currentLanguage, say } from '../language/words'
import { engineUpdateStore, installEngine, lookForEngine } from './engineUpdate'
import { programStore } from './programStore'
import { fetchProgram, lookForProgram, programUpdateStore } from './programUpdate'
import { changeSettings, settingsStore } from './settingsStore'

const PAUSE = interfaceConfiguration.updateCheckHours * 60 * 60 * 1000

const notice = (text: string) =>
  tell(text, { icon: RefreshCw }, interfaceConfiguration.noticeMilliseconds)

/** What was agreed to once holds for a newer version only as long as it asks for no more. */
export function wantsNoMore(newer: ExtensionManifest, held: ExtensionManifest): boolean {
  return (
    newer.kind === held.kind &&
    newer.permissions.every((permission) => held.permissions.includes(permission)) &&
    newer.addresses.every((address) => held.addresses.includes(address))
  )
}

async function renew(extension: Extension): Promise<void> {
  const { source, manifest } = await fetchUpdate(extension.identifier)
  // It stays on offer, and the person is asked as for a new one.
  if (!wantsNoMore(manifest, extension)) return
  await installExtension(source, extension.identifier)
  const name = chooseWords(manifest.name, currentLanguage())
  notice(say('updates.done', { name, version: manifest.version }))
}

async function careForExtensions(): Promise<void> {
  await checkUpdates()
  const versions = sourceStore.read().updates?.versions ?? {}
  const due = extensionStore
    .read()
    .extensions.filter((each) => each.updatesItself && versions[each.identifier])
  // One after the other: they share the folder in which they wait.
  for (const extension of due) await renew(extension).catch(() => undefined)
  const count = Object.keys(sourceStore.read().updates?.versions ?? {}).length
  if (count > 0 && settingsStore.read().checksUpdates) notice(say('updates.found', { count }))
}

async function careForEngine(): Promise<void> {
  const { checksUpdates, updatesEngineItself } = settingsStore.read()
  if (!checksUpdates && !updatesEngineItself) return
  await lookForEngine()
  const { found } = engineUpdateStore.read()
  if (!found?.isNewer) return
  if (updatesEngineItself && found.canInstall && !engineStore.read().isRunning) {
    await installEngine()
    if (!engineUpdateStore.read().problem) return notice(say('updates.engineDone'))
  }
  notice(`mpv: ${say('updates.engineNew', { version: found.newest })}`)
}

async function careForProgram(): Promise<void> {
  const { checksUpdates, updatesProgramItself } = settingsStore.read()
  if (!programStore.read().renewsItself || (!checksUpdates && !updatesProgramItself)) return
  await lookForProgram()
  const { found } = programUpdateStore.read()
  if (!found?.isNewer) return
  const version = found.newest
  if (updatesProgramItself) await fetchProgram()
  const isReady = programUpdateStore.read().isReady
  const news = isReady ? 'updates.programReady' : 'updates.version'
  notice(isReady ? say(news, { version }) : `Longtake: ${say(news, { version })}`)
}

/** Once a day at most, and only for those who ticked it. */
export async function careForUpdates(now = Date.now()): Promise<void> {
  const { checksUpdates, updatesEngineItself, updatesProgramItself, updatesCheckedAt } =
    settingsStore.read()
  const renewsOne = extensionStore.read().extensions.some((each) => each.updatesItself)
  if (![checksUpdates, updatesEngineItself, updatesProgramItself, renewsOne].includes(true)) return
  if (now - updatesCheckedAt < PAUSE) return
  await changeSettings({ updatesCheckedAt: now })
  await careForExtensions()
  await careForEngine()
  await careForProgram()
}
