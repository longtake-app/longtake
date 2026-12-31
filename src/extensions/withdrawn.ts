import type { Catalogue } from './extensionSources'
import { extensionStore, setExtensionEnabled } from './extensionStore'
import type { Extension } from './extensionTypes'

/** Found to be harmful after it was listed. It came from the list, so the list may take it back. */
export function isWithdrawn(extension: Extension, catalogue: Catalogue | null): boolean {
  const isListed = extension.origin?.from === 'catalogue'
  return isListed && !!catalogue?.withdrawn.some((each) => each.identifier === extension.identifier)
}

export async function switchOffWithdrawn(catalogue: Catalogue | null): Promise<void> {
  const { extensions } = extensionStore.read()
  for (const extension of extensions) {
    if (extension.isEnabled && isWithdrawn(extension, catalogue)) {
      await setExtensionEnabled(extension, false)
    }
  }
}
