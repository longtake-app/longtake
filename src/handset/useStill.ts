import { useEffect, useRef, useState } from 'react'

import { page as phoneConfiguration } from '../../config/phone.json'
import { pictureOf } from './handsetStore'

const { pictureSeconds } = phoneConfiguration

/**
 * A picture of the film near this moment. While a finger moves, the latest wanted one is asked for
 * as soon as the one before is there, so that a slow network does not lag behind it.
 */
export function useStill(title: string, seconds: number, isExact: boolean): string | null {
  const [address, setAddress] = useState<string | null>(null)
  const shown = useRef<{ title: string; seconds: number } | null>(null)
  const wanted = useRef<{ title: string; seconds: number } | null>(null)
  const isAsking = useRef(false)

  useEffect(() => {
    const isOther = shown.current?.title !== title
    const away = Math.abs((shown.current?.seconds ?? 0) - seconds)
    if (!isOther && away < (isExact ? 1 : pictureSeconds)) return
    wanted.current = { title, seconds }
    if (isAsking.current) return

    async function ask() {
      isAsking.current = true
      while (wanted.current) {
        const next = wanted.current
        wanted.current = null
        shown.current = next
        const found = await pictureOf({ kind: 'moment', seconds: next.seconds })
        if (found) setAddress(found)
      }
      isAsking.current = false
    }
    void ask()
  }, [title, seconds, isExact])

  // The former picture is let go a moment after the next one has come over it.
  useEffect(
    () => () => void (address && setTimeout(() => URL.revokeObjectURL(address), 2000)),
    [address],
  )
  return address
}
