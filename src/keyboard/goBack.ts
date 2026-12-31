import { closePanel, setFullscreen, viewStore } from '../window/viewStore'

/** Closes the topmost thing only, so that one press never does two things. */
export function goBack(): void {
  const { showsShortcuts, panel, isFullscreen } = viewStore.read()
  if (showsShortcuts) viewStore.change({ showsShortcuts: false })
  else if (panel) closePanel()
  else if (isFullscreen) void setFullscreen(false)
}
