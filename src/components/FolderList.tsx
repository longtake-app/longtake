import { FolderHeart, FolderPlus, X } from 'lucide-react'

import { shell } from '../bridge/shell'
import { engineStore } from '../engine/engineStore'
import { useWords } from '../language/words'
import { Fold, FoldingRows } from '../movement/Fold'
import { folderOfFilm, withFolder } from '../text/folders'
import { Button } from './Button'
import styles from './FolderList.module.css'
import { IconButton } from './IconButton'

interface FolderListProperties {
  folders: string[]
  onChange: (folders: string[]) => void
  /** What it means that there is none. */
  empty?: string
}

/** Folders that something is for. The one of the film that is open is a press away. */
export function FolderList({ folders, onChange, empty }: FolderListProperties) {
  const { say } = useWords()
  const here = folderOfFilm(engineStore.use((engine) => engine.file))
  const isHereNew = here !== null && withFolder(folders, here) !== folders

  async function choose() {
    const title = say('rules.addFolder')
    const [chosen] = await shell().chooseFiles({ title, name: '', endings: [], folder: true })
    if (chosen) onChange(withFolder(folders, chosen))
  }

  return (
    <div className={styles.folders}>
      <FoldingRows rows={folders} keyOf={(folder) => folder}>
        {(folder) => (
          <div className={styles.folder}>
            <bdi>{folder}</bdi>
            <IconButton
              icon={X}
              size="small"
              side="left"
              label={say('rules.removeFolder')}
              onPress={() => onChange(folders.filter((each) => each !== folder))}
            />
          </div>
        )}
      </FoldingRows>
      <Fold>{empty && folders.length === 0 && <small>{empty}</small>}</Fold>
      <Fold>
        {isHereNew && (
          <Button icon={FolderHeart} onPress={() => onChange(withFolder(folders, here))}>
            {say('rules.thisFolder')}
          </Button>
        )}
      </Fold>
      <Button icon={FolderPlus} look="quiet" onPress={() => void choose()}>
        {say('rules.addFolder')}
      </Button>
    </div>
  )
}
