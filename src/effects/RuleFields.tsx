import { FolderHeart, FolderPlus, X } from 'lucide-react'

import interfaceConfiguration from '../../config/interface.json'
import { shell } from '../bridge/shell'
import { Button } from '../components/Button'
import { Choice } from '../components/Choice'
import { IconButton } from '../components/IconButton'
import { Switch } from '../components/Switch'
import { engineStore } from '../engine/engineStore'
import { useWords } from '../language/words'
import { Fold, FoldingRows } from '../movement/Fold'
import { PanelRow } from '../panels/PanelSection'
import { settingsStore } from '../settings/settingsStore'
import { addFolder, changeRule, folderOfFilm, WITHOUT_LIMITS } from './effectRules'
import styles from './RuleFields.module.css'

const ANY_SIZE = 0
const sizes = [ANY_SIZE, ...interfaceConfiguration.effectRules.highestLines]
const places = ['all', 'folders'] as const

/** For which films the effect of this name works: the same for every effect. */
export function RuleFields({ name }: { name: string }) {
  const { say } = useWords()
  const rule = settingsStore.use((settings) => settings.effectRules[name]) ?? WITHOUT_LIMITS
  return (
    <div className={styles.fields}>
      <div className={styles.block}>
        <span>{say('rules.where')}</span>
        <Choice
          label={say('rules.where')}
          options={places.map((value) => ({ value, text: say(`rules.${value}`) }))}
          chosen={rule.isForFolders ? 'folders' : 'all'}
          onChoose={(value) => void changeRule(name, { isForFolders: value === 'folders' })}
        />
        <Fold>{rule.isForFolders && <Folders name={name} folders={rule.folders} />}</Fold>
      </div>
      <div className={styles.block}>
        <span>{say('rules.highest')}</span>
        <Choice
          label={say('rules.highest')}
          options={sizes.map((value) => ({
            value,
            text: value === ANY_SIZE ? say('rules.anySize') : `${value}p`,
          }))}
          chosen={rule.highestLines ?? ANY_SIZE}
          onChoose={(value) => void changeRule(name, { highestLines: value || null })}
        />
      </div>
      <PanelRow label={say('rules.skipsHdr')}>
        <Switch
          label={say('rules.skipsHdr')}
          isOn={rule.skipsHdr}
          onChange={(skipsHdr) => void changeRule(name, { skipsHdr })}
        />
      </PanelRow>
    </div>
  )
}

function Folders({ name, folders }: { name: string; folders: string[] }) {
  const { say } = useWords()
  const here = folderOfFilm(engineStore.use((engine) => engine.file))
  const isHereNew = here !== null && !folders.includes(here)

  async function choose() {
    const title = say('rules.addFolder')
    const [chosen] = await shell().chooseFiles({ title, name: '', endings: [], folder: true })
    if (chosen) await addFolder(name, chosen)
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
              onPress={() =>
                void changeRule(name, { folders: folders.filter((each) => each !== folder) })
              }
            />
          </div>
        )}
      </FoldingRows>
      <Fold>{folders.length === 0 && <small>{say('rules.noFolder')}</small>}</Fold>
      <Fold>
        {isHereNew && (
          <Button icon={FolderHeart} onPress={() => void addFolder(name, here)}>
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
