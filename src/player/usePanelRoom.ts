import { useEffect } from 'react'

import { engineStore } from '../engine/engineStore'
import { onlyLatest } from '../engine/onlyLatest'
import { command, playback } from '../engine/playback'
import { programStore } from '../settings/programStore'
import { settingsStore } from '../settings/settingsStore'
import { viewStore } from '../window/viewStore'
import { shareOfPicture } from './shareOfPicture'
import { usePanelGlide } from './usePanelGlide'

const MARGIN = 'video-margin-ratio-right'
/** Plain subtitles are centred in the whole window when mpv may use the room beside the film. */
const SUBTITLES_BESIDE = 'sub-use-margins'
/** Below this the film would be too small beside the panel, so the panel covers it. */
const NARROWEST_FILM = 560
/** The one way of drawing in mpv that can move the edge of the glass without a new shader. */
const ABLE_DRIVER = 'gpu-next'

const setMargin = onlyLatest((share: number) => command('set_property', MARGIN, share))

let hasGlass = false
const setGlass = onlyLatest(async (share: number) => {
  const { panelShader } = programStore.read()
  if (!panelShader || (share === 0 && !hasGlass)) return
  if (!hasGlass && (await command('get_property', 'current-vo')) !== ABLE_DRIVER) return
  const edge = shareOfPicture(1 - share, engineStore.read().screenSize)
  await command('change-list', 'glsl-shader-opts', 'append', `longtake_panel=${edge.toFixed(4)}`)
  if (share > 0 && !hasGlass) await playback.addShader(panelShader)
  if (share === 0) await playback.removeShader(panelShader)
  hasGlass = share > 0
})

/**
 * Either the film makes room for an open panel and glides along with it, or it stays where it is
 * and shines through the panel, as the person chose.
 */
export function usePanelRoom(): void {
  const isOpen = viewStore.use((view) => view.panel !== null)
  const background = settingsStore.use((settings) => settings.panelBackground)
  const makesRoom = isOpen && background === 'solid'
  // Every film begins with a new engine, which knows nothing of the glass before it.
  useEffect(() => void (hasGlass = false), [])
  useEffect(() => void command('set_property', SUBTITLES_BESIDE, !makesRoom), [makesRoom])
  usePanelGlide(makesRoom, NARROWEST_FILM, setMargin)
  usePanelGlide(isOpen && background === 'frosted', 0, setGlass)
}
