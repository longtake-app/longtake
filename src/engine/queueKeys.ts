import type { QueueEntry } from './engineTypes'

/** A name for each entry that stays its own when others go. mpv gives it a number since 0.33. */
export function keysOfQueue(queue: QueueEntry[]): string[] {
  const seen = new Map<string, number>()
  return queue.map(({ id, filename }) => {
    if (id !== undefined) return String(id)
    const number = (seen.get(filename) ?? 0) + 1
    seen.set(filename, number)
    return `${filename} ${number}`
  })
}
