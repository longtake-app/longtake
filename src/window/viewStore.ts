import { shell } from '../bridge/shell'
import { createStore } from '../state/createStore'

export type PanelName =
  'tracks' | 'picture' | 'queue' | 'cast' | 'phone' | 'extensions' | 'settings'
/** An extension's panel is named after the extension, with this in front. */
export const EXTENSION_PANEL = 'extension:'
export type OpenPanel = PanelName | `${typeof EXTENSION_PANEL}${string}`
export const panelOf = (identifier: string): OpenPanel => `${EXTENSION_PANEL}${identifier}`

interface View {
  panel: OpenPanel | null
  lastPanel: OpenPanel
  isFullscreen: boolean
  showsShortcuts: boolean
  staysOnTop: boolean
}

export const viewStore = createStore<View>({
  panel: null,
  lastPanel: 'tracks',
  isFullscreen: false,
  showsShortcuts: false,
  staysOnTop: false,
})

export function openPanel(panel: OpenPanel): void {
  viewStore.change({ panel, lastPanel: panel })
}

export function closePanel(): void {
  viewStore.change({ panel: null })
}

/** The button that opened a panel closes it too. */
export function togglePanel(panel: OpenPanel = viewStore.read().lastPanel): void {
  if (viewStore.read().panel === panel) closePanel()
  else openPanel(panel)
}

export async function setFullscreen(isFullscreen: boolean): Promise<void> {
  viewStore.change({ isFullscreen })
  await shell().window.setFullscreen(isFullscreen)
}

export async function setStaysOnTop(staysOnTop: boolean): Promise<void> {
  viewStore.change({ staysOnTop })
  await shell().window.setStaysOnTop(staysOnTop)
}
