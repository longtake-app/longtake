import { shell } from '../bridge/shell'
import { createStore } from '../state/createStore'

export interface HistoryEntry {
  identifier: string
  film: string
  title: string
  position: number
  duration: number
  isWatched: boolean
  openedAt: number
}

export const historyStore = createStore<{ entries: HistoryEntry[]; isKnown: boolean }>({
  entries: [],
  isKnown: false,
})

export async function readHistory(): Promise<void> {
  const entries = await shell().invoke<HistoryEntry[]>('history_list')
  historyStore.change({ entries, isKnown: true })
}

/** One film, or all of them. The films themselves are never touched. */
export async function forgetHistory(identifier: string | null): Promise<void> {
  const entries = await shell().invoke<HistoryEntry[]>('history_forget', { identifier })
  historyStore.change({ entries })
}
