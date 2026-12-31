import { ShieldAlert } from 'lucide-react'

import { tell } from '../feedback/feedbackStore'
import { chooseWords, currentLanguage, say } from '../language/words'
import { sourceStore, type Catalogue } from './extensionSources'
import { extensionStore, setExtensionEnabled } from './extensionStore'
import type { Extension } from './extensionTypes'

/** Found to be harmful after it was listed. It came from the list, so the list may take it back. */
export function isWithdrawn(extension: Extension, catalogue: Catalogue | null): boolean {
  const isListed = extension.origin?.from === 'catalogue'
  return isListed && !!catalogue?.withdrawn.some((each) => each.identifier === extension.identifier)
}

async function switchOffWithdrawn(): Promise<void> {
  const { catalogue } = sourceStore.read()
  const { extensions } = extensionStore.read()
  for (const extension of extensions) {
    if (extension.isEnabled && isWithdrawn(extension, catalogue)) {
      await setExtensionEnabled(extension, false)
      const name = chooseWords(extension.name, currentLanguage())
      tell(say('extensions.off', { name }), { icon: ShieldAlert })
    }
  }
}

/** Whichever way a newer list came in, what it takes back is switched off. */
export function followWithdrawn(): () => void {
  let seen = sourceStore.read().catalogue
  return sourceStore.subscribe(() => {
    const { catalogue } = sourceStore.read()
    if (catalogue === seen) return
    seen = catalogue
    void switchOffWithdrawn()
  })
}
