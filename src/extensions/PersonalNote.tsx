import { SlidersHorizontal } from 'lucide-react'
import { useEffect, useState } from 'react'

import presetConfiguration from '../../config/picture-presets.json'
import { shell } from '../bridge/shell'
import { Button } from '../components/Button'
import { engineStore } from '../engine/engineStore'
import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { openPanel } from '../window/viewStore'
import styles from './ExtensionCard.module.css'
import type { ExtensionManifest } from './extensionTypes'

/** Whether every file of this effect lies in the person's own mpv folder already. */
function useIsPersonal({ kind, files }: ExtensionManifest): boolean {
  const [isPersonal, setIsPersonal] = useState(false)
  const all = files.join('\n')
  useEffect(() => {
    if (kind !== 'effect') return
    const wanted = { folder: presetConfiguration.folder, sets: [all.split('\n')] }
    const ask = shell().invoke<(string[] | null)[]>('personal_shaders', wanted)
    void ask.then(([found]) => setIsPersonal(Boolean(found)))
  }, [kind, all])
  return isPersonal
}

/** Put in twice, an effect works twice: that is worth a word before it happens. */
export function PersonalNote({ manifest }: { manifest: ExtensionManifest }) {
  const { say } = useWords()
  const isPersonal = useIsPersonal(manifest)
  const isFilmOpen = engineStore.use((engine) => engine.isRunning)
  return (
    <Fold>
      {isPersonal && (
        <div className={styles.personal}>
          <span>{say('discover.personal')}</span>
          {isFilmOpen && (
            <Button icon={SlidersHorizontal} onPress={() => openPanel('picture')}>
              {say('discover.usePersonal')}
            </Button>
          )}
        </div>
      )}
    </Fold>
  )
}
