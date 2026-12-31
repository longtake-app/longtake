import { settingsStore } from '../settings/settingsStore'
import { createStore } from '../state/createStore'

/** Whether the person is there: moved the pointer or pressed something a moment ago. */
export const presenceStore = createStore({ isAwake: true })

let timer: ReturnType<typeof setTimeout> | undefined

export function wakeControls(): void {
  clearTimeout(timer)
  presenceStore.change({ isAwake: true })
  const milliseconds = settingsStore.read().hideControlsSeconds * 1000
  timer = setTimeout(() => presenceStore.change({ isAwake: false }), milliseconds)
}

/** The pointer left the window, so nobody is about to press anything. */
export function restControls(): void {
  clearTimeout(timer)
  presenceStore.change({ isAwake: false })
}
