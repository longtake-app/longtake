import interfaceConfiguration from '../../config/interface.json'
import { engineStore } from '../engine/engineStore'
import type { QueueEntry } from '../engine/engineTypes'
import { settingsStore } from '../settings/settingsStore'

const { nextEpisodeSeconds } = interfaceConfiguration

/** The film behind this one, once this one is nearly over. */
export function useNextFilm(): QueueEntry | null {
  const queue = engineStore.use((engine) => engine.queue)
  const left = engineStore.use((engine) => Math.ceil(engine.duration - engine.position))
  const isLong = engineStore.use((engine) => engine.duration > nextEpisodeSeconds * 4)
  const isWanted = settingsStore.use((settings) => settings.showsNextEpisode)
  const current = queue.findIndex((entry) => entry.current === true)
  if (!isWanted || !isLong || left > nextEpisodeSeconds || current < 0) return null
  return queue[current + 1] ?? null
}
