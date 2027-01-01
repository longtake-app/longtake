import { useRef, type PointerEvent, type WheelEvent } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { shell } from '../bridge/shell'
import { playback } from '../engine/playback'
import { gatherSideways, isSideways } from '../controls/sidewaysWheel'
import { changeVolume, keyboardActions } from '../keyboard/keyboardActions'
import { setFullscreen, togglePanel, viewStore } from '../window/viewStore'
import styles from './Player.module.css'

const { volumeStep } = interfaceConfiguration
const { stepForward, stepBack } = keyboardActions
const turnSideways = gatherSideways((direction) => (direction > 0 ? stepForward : stepBack)?.())

function turnWheel(event: WheelEvent) {
  if (isSideways(event)) return turnSideways(event)
  if (event.deltaY !== 0) changeVolume(-Math.sign(event.deltaY) * volumeStep)
}

/** The film itself is below the page; this is what hears the pointer above it. */
export function PictureSurface() {
  const pressedAt = useRef<{ x: number; y: number } | null>(null)

  function move({ clientX, clientY }: PointerEvent) {
    const start = pressedAt.current
    if (!start) return
    const distance = Math.hypot(clientX - start.x, clientY - start.y)
    if (distance < interfaceConfiguration.dragDistance) return
    pressedAt.current = null
    if (!viewStore.read().isFullscreen) void shell().window.startDragging()
  }

  return (
    <div
      className={styles.surface}
      onPointerDown={({ button, clientX, clientY }) => {
        if (button === 0) pressedAt.current = { x: clientX, y: clientY }
      }}
      onPointerMove={move}
      onClick={() => {
        // Null when the window was dragged: that was no press on the film.
        if (pressedAt.current) void playback.togglePlaying()
        pressedAt.current = null
      }}
      onDoubleClick={() => void setFullscreen(!viewStore.read().isFullscreen)}
      onContextMenu={(event) => {
        event.preventDefault()
        togglePanel()
      }}
      onWheel={turnWheel}
    />
  )
}
