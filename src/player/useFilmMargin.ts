import { useEffect } from 'react'

import { command } from '../engine/playback'
import { viewStore } from '../window/viewStore'

const MARGIN = 'video-margin-ratio-right'
/** Plain subtitles are centred in the whole window when mpv may use the room beside the film. */
const SUBTITLES_BESIDE = 'sub-use-margins'
const PANEL_WIDTH = '--panel-width'
/** Below this the film would be too small beside the panel, so the panel covers it. */
const NARROWEST_FILM = 560

/** An open panel stands beside the film and does not cover it. */
export function useFilmMargin(): void {
  const isPanelOpen = viewStore.use((view) => view.panel !== null)
  useEffect(() => {
    function settle() {
      const style = getComputedStyle(document.documentElement)
      const width = Number.parseFloat(style.getPropertyValue(PANEL_WIDTH)) || 0
      const isBeside = isPanelOpen && window.innerWidth - width >= NARROWEST_FILM
      void command('set_property', MARGIN, isBeside ? width / window.innerWidth : 0)
      void command('set_property', SUBTITLES_BESIDE, !isBeside)
    }
    settle()
    window.addEventListener('resize', settle)
    return () => window.removeEventListener('resize', settle)
  }, [isPanelOpen])
}
