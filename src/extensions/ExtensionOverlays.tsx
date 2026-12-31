import { ExtensionFrame } from './ExtensionFrame'
import { extensionStore } from './extensionStore'

/** What extensions draw over the film, below the controls. */
export function ExtensionOverlays() {
  const extensions = extensionStore.use((store) => store.extensions)
  const drawing = extensions.filter(
    ({ isEnabled, overlay, permissions }) =>
      isEnabled && overlay && permissions.includes('overlay'),
  )
  return drawing.map((extension) => (
    <ExtensionFrame key={extension.identifier} extension={extension} isOverlay />
  ))
}
