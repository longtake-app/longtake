import { useEffect, useRef } from 'react'

import { CastScene } from '../cast/CastScene'
import { ControlDock } from '../controls/ControlDock'
import { useEffectRules } from '../effects/useEffectRules'
import { engineStore } from '../engine/engineStore'
import { learnPersonalKeys } from '../keyboard/personalKeys'
import { changeSettings, settingsStore } from '../settings/settingsStore'
import interfaceConfiguration from '../../config/interface.json'
import { beginStyle } from '../subtitles/subtitleStyleStore'
import { ExtensionOverlays } from '../extensions/ExtensionOverlays'
import { presenceStore, restControls, wakeControls } from '../window/presence'
import { viewStore } from '../window/viewStore'
import { Offers } from './Offers'
import { PictureSurface } from './PictureSurface'
import styles from './Player.module.css'
import { SoundCover } from './SoundCover'
import { useSecondPlace } from './secondPlace'
import { useSubtitleLift } from './subtitleLift'
import { useMediaControls } from './useMediaControls'
import { useTaskbarProgress } from './useTaskbarProgress'
import { usePanelRoom } from './usePanelRoom'

export function Player() {
  const isAwake = presenceStore.use((presence) => presence.isAwake)
  const isPaused = engineStore.use((engine) => engine.isPaused || engine.isAtEnd)
  const isPanelOpen = viewStore.use((view) => view.panel !== null)
  const lower = useRef<HTMLDivElement>(null)
  const areShown = isAwake || isPaused || isPanelOpen
  useKeptVolume()
  useNewFilm()
  useEffect(() => void beginStyle(), [])
  useMediaControls()
  useTaskbarProgress()
  usePanelRoom()
  useEffectRules()
  useSubtitleLift(lower, areShown)
  useSecondPlace(areShown)

  return (
    <div
      className={styles.player}
      data-controls={areShown}
      data-panel={isPanelOpen}
      onPointerMove={wakeControls}
      onPointerDown={wakeControls}
      onKeyDown={(event) => event.target !== document.body && wakeControls()}
      onPointerLeave={restControls}
    >
      <SoundCover />
      <PictureSurface />
      <ExtensionOverlays />
      <CastScene />
      <div className={styles.shade} />
      <div className={styles.lower}>
        <Offers />
        <div ref={lower} className={styles.dockPlace}>
          <ControlDock />
        </div>
      </div>
    </div>
  )
}

/** The next film begins as loud as this one was. */
function useKeptVolume() {
  const volume = engineStore.use((engine) => Math.round(engine.volume))
  useEffect(() => {
    const keep = () => {
      if (settingsStore.read().volume !== volume) void changeSettings({ volume })
    }
    const timer = setTimeout(keep, interfaceConfiguration.volumeSaveMilliseconds)
    return () => clearTimeout(timer)
  }, [volume])
}

function useNewFilm() {
  const file = engineStore.use((engine) => engine.file)
  useEffect(() => {
    if (!file) return
    wakeControls()
    void learnPersonalKeys()
  }, [file])
}
