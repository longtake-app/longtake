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

export const historyStore = createStore<{ entries: HistoryEntry[] }>({ entries: [] })

export async function readHistory(): Promise<void> {
  historyStore.change({ entries: await shell().invoke<HistoryEntry[]>('history_list') })
}

/** One film, or all of them. The films themselves are never touched. */
export async function forgetHistory(identifier: string | null): Promise<void> {
  const entries = await shell().invoke<HistoryEntry[]>('history_forget', { identifier })
  historyStore.change({ entries })
}
