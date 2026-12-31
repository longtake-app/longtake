import engineAccess from '../../config/extension-engine.json'
import interfaceConfiguration from '../../config/interface.json'
import { shell } from '../bridge/shell'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { tell } from '../feedback/feedbackStore'
import { limit } from '../text/numbers'
import { readAddress } from '../window/addresses'
import type { Extension, Permission } from './extensionTypes'

export type Values = Record<string, unknown>

interface PanelAction {
  permission: Permission
  run: (values: Values, extension: Extension) => unknown
}

const LONGEST_MESSAGE = 120

function numberIn(values: Values, name: string): number {
  const value = values[name]
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`"${name}" has to be a number`)
  }
  return value
}

/** The place in the queue that is meant, and never one that is not there. */
function placeIn(values: Values): number {
  const place = numberIn(values, 'place')
  if (!engineStore.read().queue[place]) throw new Error(`there is no place ${place} in the queue`)
  return place
}

function known(list: string[], name: unknown, what: string): string {
  const text = String(name)
  if (!list.includes(text)) throw new Error(`"${text}" is not a ${what} that extensions may use`)
  return text
}

const plain = (value: unknown) => ['string', 'number', 'boolean'].includes(typeof value)

function engineCommand(command: unknown[]) {
  return shell().invoke('engine_command', { command })
}

const steering: Record<string, PanelAction['run']> = {
  play: () => playback.setPaused(false),
  pause: () => playback.setPaused(true),
  seek: (values) =>
    playback.seekTo(limit(numberIn(values, 'seconds'), 0, engineStore.read().duration)),
  setVolume: (values) => playback.setVolume(limit(numberIn(values, 'volume'), 0, 100)),
  showMessage: ({ text }) =>
    tell(
      String(text ?? '').slice(0, LONGEST_MESSAGE),
      {},
      interfaceConfiguration.noticeMilliseconds,
    ),
}

const remembering: Record<string, PanelAction['run']> = {
  readStorage: (_values, { identifier }) =>
    shell().invoke('extension_storage_read', { identifier }),
  writeStorage: ({ content }, { identifier }) =>
    shell().invoke('extension_storage_write', { identifier, content }),
}

const queueing: Record<string, PanelAction['run']> = {
  readQueue: () =>
    engineStore.read().queue.map(({ filename, title, current }) => ({
      file: filename,
      title: title ?? null,
      isCurrent: current === true,
    })),
  playPlace: (values) => playback.playQueued(placeIn(values)),
  removePlace: (values) => playback.removeQueued(placeIn(values)),
  /** Addresses only: a panel cannot make the player open files of the person. */
  addAddress: ({ address }) => {
    const known = readAddress(String(address))
    if (!known) throw new Error('that is not an address that can be played')
    return playback.addToQueue(known)
  },
}

const engineering: Record<string, PanelAction['run']> = {
  readEngine: ({ name }) =>
    engineCommand(['get_property', known(engineAccess.readable, name, 'property')]),
  setEngine: ({ name, value }) => {
    if (!plain(value)) throw new Error('"value" has to be a text, a number or a yes or no')
    return engineCommand(['set_property', known(engineAccess.settable, name, 'property'), value])
  },
  runEngine: ({ command, options = [] }) => {
    if (!Array.isArray(options) || !options.every(plain)) {
      throw new Error('"options" has to be a list of texts and numbers')
    }
    return engineCommand([known(engineAccess.commands, command, 'command'), ...options])
  },
}

const withPermission = (permission: Permission, actions: Record<string, PanelAction['run']>) =>
  Object.entries(actions).map(([name, run]) => [name, { permission, run }] as const)

/** Everything a panel can ask for, and what the person must have agreed to for it. */
export const panelActions: Record<string, PanelAction> = Object.fromEntries([
  ...withPermission('controlPlayback', steering),
  ...withPermission('storage', remembering),
  ...withPermission('queue', queueing),
  ...withPermission('engine', engineering),
])
