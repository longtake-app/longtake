import type { LucideIcon } from 'lucide-react'

import interfaceConfiguration from '../../config/interface.json'
import { createStore } from '../state/createStore'

export interface Feedback {
  number: number
  text: string
  icon?: LucideIcon
  /** From 0 to 1, for what has a level, such as the volume. */
  level?: number
}

export const feedbackStore = createStore<{ shown: Feedback | null }>({ shown: null })

let timer: ReturnType<typeof setTimeout> | undefined
let number = 0

/** Says for a moment what a key or the wheel did, when no control on the screen shows it. */
export function tell(
  text: string,
  more: Omit<Feedback, 'number' | 'text'> = {},
  milliseconds: number = interfaceConfiguration.feedbackMilliseconds,
): void {
  clearTimeout(timer)
  number += 1
  feedbackStore.change({ shown: { number, text, ...more } })
  timer = setTimeout(() => feedbackStore.change({ shown: null }), milliseconds)
}
