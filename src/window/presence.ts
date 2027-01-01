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

/**
 * Once the pointer has left the window nobody is about to press anything. From the film to the bar
 * above it is no way out: to hide the bar then would bring the pointer back to the film, and so on.
 */
export function restControls({ relatedTarget }: { relatedTarget: EventTarget | null }): void {
  // Outside of the window React names the window itself, which is no part of the page.
  if (relatedTarget instanceof Node) return
  clearTimeout(timer)
  presenceStore.change({ isAwake: false })
}
