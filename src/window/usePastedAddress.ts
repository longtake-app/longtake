import { useEffect } from 'react'

import { playback } from '../engine/playback'
import { readAddress } from './addresses'

/** An address that is pasted anywhere but in a field is one to watch. */
export function usePastedAddress(): void {
  useEffect(() => {
    function paste(event: ClipboardEvent) {
      if (event.target instanceof HTMLInputElement) return
      const text = event.clipboardData?.getData('text') ?? ''
      // Whole addresses only: any other word in the clipboard was not meant for this.
      const address = text.includes('://') ? readAddress(text) : null
      if (address) void playback.open([address])
    }
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  }, [])
}
