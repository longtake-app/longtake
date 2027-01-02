import interfaceConfiguration from '../../config/interface.json'
import { Choice } from '../components/Choice'
import { FolderList } from '../components/FolderList'
import { Switch } from '../components/Switch'
import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { PanelRow } from '../panels/PanelSection'
import { settingsStore } from '../settings/settingsStore'
import { changeRule, WITHOUT_LIMITS } from './effectRules'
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
        <Fold>
          {rule.isForFolders && (
            <FolderList
              folders={rule.folders}
              empty={say('rules.noFolder')}
              onChange={(folders) => void changeRule(name, { folders })}
            />
          )}
        </Fold>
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
