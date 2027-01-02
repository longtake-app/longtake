import { useEffect, useState } from 'react'

import { handsetStore, positionNow } from './handsetStore'

const LOOKS_MILLISECONDS = 250

/** Where the film is, counted on between two words of the PC. */
export function usePosition(): number {
  const at = handsetStore.use((handset) => handset.at)
  const [position, setPosition] = useState(positionNow)
  useEffect(() => {
    const look = () => setPosition(positionNow())
    look()
    const timer = setInterval(look, LOOKS_MILLISECONDS)
    return () => clearInterval(timer)
  }, [at])
  return position
}
