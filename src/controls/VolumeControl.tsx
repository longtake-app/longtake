import { Volume1, Volume2, VolumeX } from 'lucide-react'

import interfaceConfiguration from '../../config/interface.json'
import { IconButton } from '../components/IconButton'
import { Slider } from '../components/Slider'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { useWords } from '../language/words'
import styles from './ControlDock.module.css'

const LOUD = 50

export function VolumeControl() {
  const { say } = useWords()
  const volume = engineStore.use((engine) => Math.round(engine.volume))
  const isMuted = engineStore.use((engine) => engine.isMuted)
  const isSilent = isMuted || volume === 0

  function change(next: number) {
    if (isMuted) void playback.setMuted(false)
    engineStore.change({ volume: next })
    void playback.setVolume(next)
  }

  return (
    <div className={styles.volume}>
      <IconButton
        icon={isSilent ? VolumeX : volume > LOUD ? Volume2 : Volume1}
        label={say(isMuted ? 'control.unmute' : 'control.mute')}
        action="toggleMute"
        onPress={() => void playback.setMuted(!isMuted)}
      />
      <div className={styles.volumeSlider}>
        <Slider
          label={say('control.volume')}
          value={isMuted ? 0 : volume}
          lowest={0}
          highest={100}
          step={interfaceConfiguration.volumeStep / 5}
          valueText={say('feedback.volume', { volume })}
          onChange={change}
        />
      </div>
    </div>
  )
}
