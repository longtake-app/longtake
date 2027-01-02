import interfaceConfiguration from '../../config/interface.json'
import { engineStore } from '../engine/engineStore'
import type { EngineState, QueueEntry } from '../engine/engineTypes'
import { settingsStore } from '../settings/settingsStore'

const { nextEpisodeSeconds } = interfaceConfiguration

type Running = Pick<EngineState, 'queue' | 'duration' | 'position'>

/** The film behind this one, once this one is nearly over. */
export function nextFilmOf({ queue, duration, position }: Running): QueueEntry | null {
  const isNearlyOver = Math.ceil(duration - position) <= nextEpisodeSeconds
  const isLong = duration > nextEpisodeSeconds * 4
  const current = queue.findIndex((entry) => entry.current === true)
  return isLong && isNearlyOver && current >= 0 ? (queue[current + 1] ?? null) : null
}

export function useNextFilm(): QueueEntry | null {
  const next = engineStore.use(nextFilmOf)
  const isWanted = settingsStore.use((settings) => settings.showsNextEpisode)
  return isWanted ? next : null
}
