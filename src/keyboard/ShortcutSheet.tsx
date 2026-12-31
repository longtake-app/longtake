import shortcuts from '../../config/shortcuts.json'
import { Sheet } from '../components/Sheet'
import { useWords, type WordName } from '../language/words'
import { viewStore } from '../window/viewStore'
import { shownKeys } from './keyNames'
import styles from './ShortcutSheet.module.css'

const groups = [...new Set(shortcuts.map((shortcut) => shortcut.group))]
const close = () => viewStore.change({ showsShortcuts: false })

export function ShortcutSheet() {
  const { say } = useWords()
  const isShown = viewStore.use((view) => view.showsShortcuts)
  return (
    <Sheet title={say('shortcuts.title')} isShown={isShown} onClose={close}>
      <div className={styles.groups}>
        {groups.map((group) => (
          <section key={group}>
            <h3>{say(`shortcuts.${group}` as WordName)}</h3>
            {shortcuts
              .filter((shortcut) => shortcut.group === group)
              .map(({ action, keys }) => (
                <div key={action}>
                  <span>{say(`action.${action}` as WordName)}</span>
                  <Keys keys={keys[0] ?? ''} />
                </div>
              ))}
          </section>
        ))}
      </div>
    </Sheet>
  )
}

function Keys({ keys }: { keys: string }) {
  return (
    <span className={styles.keys}>
      {shownKeys(keys).map((each) => (
        <kbd key={each}>{each}</kbd>
      ))}
    </span>
  )
}
