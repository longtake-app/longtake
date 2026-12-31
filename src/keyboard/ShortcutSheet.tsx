import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'

import shortcuts from '../../config/shortcuts.json'
import { IconButton } from '../components/IconButton'
import { useWords, type WordName } from '../language/words'
import { viewStore } from '../window/viewStore'
import { shownKeys } from './keyNames'
import styles from './ShortcutSheet.module.css'

const groups = [...new Set(shortcuts.map((shortcut) => shortcut.group))]
const close = () => viewStore.change({ showsShortcuts: false })

export function ShortcutSheet() {
  const { say } = useWords()
  const dialog = useRef<HTMLDialogElement>(null)
  const isShown = viewStore.use((view) => view.showsShortcuts)
  useEffect(() => {
    if (isShown) dialog.current?.showModal()
    else dialog.current?.close()
  }, [isShown])
  return (
    <dialog ref={dialog} className={styles.sheet} onClose={close}>
      <header>
        <h2>{say('shortcuts.title')}</h2>
        <IconButton icon={X} size="small" side="left" label={say('panel.close')} onPress={close} />
      </header>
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
    </dialog>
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
