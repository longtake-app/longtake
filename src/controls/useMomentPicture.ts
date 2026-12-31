import { useEffect, useRef, useState } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { shell } from '../bridge/shell'

const pictureOf = (seconds: number) =>
  shell().pictureAddress(`moment?seconds=${seconds.toFixed(1)}`)

/**
 * A picture of the film at this moment. Only one is asked for at a time and always the latest
 * wanted one, so that a slow drive does not lag behind the pointer. Until the next one is there
 * the last one stays.
 */
export function useMomentPicture(seconds: number | null, file: string | null): string | null {
  const [shown, setShown] = useState<{ file: string | null; address: string } | null>(null)
  const wanted = useRef<number | null>(null)
  const isAsking = useRef(false)

  useEffect(() => {
    wanted.current = seconds
    if (seconds === null || isAsking.current) return

    function ask() {
      const next = wanted.current
      wanted.current = null
      if (next === null) {
        isAsking.current = false
        return
      }
      isAsking.current = true
      const address = pictureOf(next)
      const picture = new Image()
      const goOn = () => setTimeout(ask, interfaceConfiguration.previewPauseMilliseconds)
      picture.onload = () => {
        setShown({ file, address })
        goOn()
      }
      picture.onerror = goOn
      picture.src = address
    }
    ask()
  }, [seconds, file])

  return shown?.file === file ? shown.address : null
}
