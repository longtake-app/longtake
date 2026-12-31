import type { EngineState } from '../engine/engineTypes'
import type { Extension } from './extensionTypes'
import { panelActions, type Values } from './panelActions'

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
