import { useEffect } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { shell } from '../bridge/shell'
import { engineStore } from '../engine/engineStore'
import { plainTitle } from '../text/fileNames'

const { mediaPanelSeconds } = interfaceConfiguration

/** Tells Windows what is playing, for the keys of the keyboard and its own media panel. */
export function useMediaControls(): void {
  const title = engineStore.use((engine) => plainTitle(engine.title))
  const isPaused = engineStore.use((engine) => engine.isPaused)
  const duration = engineStore.use((engine) => engine.duration)
  const place = engineStore.use((engine) => engine.queue.findIndex((each) => each.current === true))
  const count = engineStore.use((engine) => engine.queue.length)
  // Windows counts on by itself; now and then it is told where the film really is.
  const step = engineStore.use((engine) => Math.floor(engine.position / mediaPanelSeconds))

  useEffect(() => {
    if (!title || duration <= 0) return
    const { position } = engineStore.read()
    const [hasPrevious, hasNext] = [place > 0, place >= 0 && place < count - 1]
    const playing = { title, isPaused, position, duration, hasPrevious, hasNext }
    void shell().invoke('media_controls_show', { playing })
  }, [title, isPaused, duration, place, count, step])

  useEffect(() => () => void shell().invoke('media_controls_show', { playing: null }), [])
}
