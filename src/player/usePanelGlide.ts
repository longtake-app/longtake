import { animate } from 'motion/react'
import { useEffect, useRef } from 'react'

import { panelGlide } from '../panels/panelGlide'

const PANEL_WIDTH = '--panel-width'

/**
 * Tells `place` which share of the window the panel takes: with every step while it slides in or
 * out, and at once when a hand changes the size of the window. Less than `narrowestRest` pixels
 * beside the panel count as none.
 */
export function usePanelGlide(
  isWanted: boolean,
  narrowestRest: number,
  place: (share: number) => void,
): void {
  const current = useRef(0)
  useEffect(() => {
    const wantedShare = () => {
      const style = getComputedStyle(document.documentElement)
      const width = Number.parseFloat(style.getPropertyValue(PANEL_WIDTH)) || 0
      const fits = window.innerWidth - width >= narrowestRest
      return isWanted && fits ? Math.min(1, width / window.innerWidth) : 0
    }
    const move = (share: number) => {
      current.current = share
      place(share)
    }
    const wanted = wantedShare()
    const isStill =
      wanted === current.current || document.documentElement.dataset.motion === 'reduced'
    const glide = isStill
      ? void move(wanted)
      : animate(current.current, wanted, { ...panelGlide, onUpdate: move })
    const settle = () => {
      glide?.stop()
      move(wantedShare())
    }
    window.addEventListener('resize', settle)
    return () => {
      glide?.stop()
      window.removeEventListener('resize', settle)
    }
  }, [isWanted, narrowestRest, place])
}
