import { animate } from 'motion/react'
import { useEffect, useRef } from 'react'

import { onlyLatest } from '../engine/onlyLatest'
import { command } from '../engine/playback'
import { panelGlide } from '../panels/panelGlide'
import { viewStore } from '../window/viewStore'

const MARGIN = 'video-margin-ratio-right'
/** Plain subtitles are centred in the whole window when mpv may use the room beside the film. */
const SUBTITLES_BESIDE = 'sub-use-margins'
const PANEL_WIDTH = '--panel-width'
/** Below this the film would be too small beside the panel, so the panel covers it. */
const NARROWEST_FILM = 560

const setMargin = onlyLatest((share: number) => command('set_property', MARGIN, share))

function wantedMargin(isPanelOpen: boolean): number {
  const style = getComputedStyle(document.documentElement)
  const width = Number.parseFloat(style.getPropertyValue(PANEL_WIDTH)) || 0
  const isBeside = isPanelOpen && window.innerWidth - width >= NARROWEST_FILM
  return isBeside ? width / window.innerWidth : 0
}

/** An open panel stands beside the film and does not cover it. The film glides along with it. */
export function useFilmMargin(): void {
  const isPanelOpen = viewStore.use((view) => view.panel !== null)
  const margin = useRef(0)
  useEffect(() => {
    function place(share: number) {
      margin.current = share
      setMargin(share)
    }
    const wanted = wantedMargin(isPanelOpen)
    void command('set_property', SUBTITLES_BESIDE, wanted === 0)
    const isStill =
      wanted === margin.current || document.documentElement.dataset.motion === 'reduced'
    const glide = isStill
      ? void place(wanted)
      : animate(margin.current, wanted, { ...panelGlide, onUpdate: place })
    // A hand that changes the window's size is followed at once.
    const settle = () => {
      glide?.stop()
      place(wantedMargin(isPanelOpen))
    }
    window.addEventListener('resize', settle)
    return () => {
      glide?.stop()
      window.removeEventListener('resize', settle)
    }
  }, [isPanelOpen])
}
