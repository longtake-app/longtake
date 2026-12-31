import { shell } from '../bridge/shell'
import { engineStore } from '../engine/engineStore'
import type { EngineState } from '../engine/engineTypes'
import { playback } from '../engine/playback'
import { tell } from '../feedback/feedbackStore'
import interfaceConfiguration from '../../config/interface.json'
import { limit } from '../text/numbers'
import type { Extension, Permission } from './extensionTypes'

type Values = Record<string, unknown>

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

/** Everything a panel can ask for, and what the person must have agreed to for it. */
export const panelActions: Record<string, PanelAction> = {
  play: { permission: 'controlPlayback', run: () => playback.setPaused(false) },
  pause: { permission: 'controlPlayback', run: () => playback.setPaused(true) },
  seek: {
    permission: 'controlPlayback',
    run: (values) => {
      const { duration } = engineStore.read()
      return playback.seekTo(limit(numberIn(values, 'seconds'), 0, duration))
    },
  },
  setVolume: {
    permission: 'controlPlayback',
    run: (values) => playback.setVolume(limit(numberIn(values, 'volume'), 0, 100)),
  },
  showMessage: {
    permission: 'controlPlayback',
    run: (values) => {
      const text = String(values.text ?? '').slice(0, LONGEST_MESSAGE)
      tell(text, {}, interfaceConfiguration.noticeMilliseconds)
    },
  },
  readStorage: {
    permission: 'storage',
    run: (_values, { identifier }) => shell().invoke('extension_storage_read', { identifier }),
  },
  writeStorage: {
    permission: 'storage',
    run: ({ content }, { identifier }) =>
      shell().invoke('extension_storage_write', { identifier, content }),
  },
}

/** The one door between a panel and the player. What was not agreed to does not pass. */
export async function answerPanel(
  extension: Extension,
  action: unknown,
  values: unknown,
): Promise<unknown> {
  const known = Object.hasOwn(panelActions, String(action)) && panelActions[String(action)]
  if (!known) throw new Error(`there is no "${String(action)}"`)
  if (!extension.permissions.includes(known.permission)) {
    throw new Error(`"${known.permission}" was not agreed to`)
  }
  return known.run((values ?? {}) as Values, extension)
}

/** What a panel that may see the playing film is told of it. */
export function playbackFor(engine: EngineState) {
  return {
    title: engine.title,
    file: engine.file,
    position: engine.position,
    duration: engine.duration,
    isPaused: engine.isPaused,
    speed: engine.speed,
    volume: engine.volume,
    chapters: engine.chapters.map(({ title, time }) => ({ title: title ?? null, time })),
  }
}
