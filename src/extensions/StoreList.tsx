import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'

import { useWords } from '../language/words'
import { Fold, FoldingRows } from '../movement/Fold'
import styles from './DiscoverExtensions.module.css'
import { renewCatalogue, sourceStore, type CatalogueEntry } from './extensionSources'
import { KindFilter, type ShownKind } from './KindFilter'
import { ListedCard } from './ListedCard'
import { switchOffWithdrawn } from './withdrawn'

/** The same as between the rows in ExtensionsPanel.module.css. */
const ROW_GAP = 10
const NONE: CatalogueEntry[] = []

/** Words in any language, the author and the identifier: people remember one or the other. */
function isMeant({ manifest }: CatalogueEntry, wanted: string): boolean {
  const { name, description, author, identifier } = manifest
  const all = [...Object.values(name), ...Object.values(description), author, identifier]
  return all.join(' ').toLowerCase().includes(wanted)
}

/** Everything of the store. It is asked for what is new each time somebody comes to look. */
export function StoreList() {
  const { say } = useWords()
  const entries = sourceStore.use(({ catalogue }) => catalogue?.entries ?? NONE)
  const isSaved = sourceStore.use((sources) => sources.isSaved)
  const [kind, setKind] = useState<ShownKind>('all')
  const [text, setText] = useState('')
  useEffect(() => {
    void renewCatalogue().then(() => switchOffWithdrawn(sourceStore.read().catalogue))
  }, [])
  const wanted = text.trim().toLowerCase()
  const isOfKind = ({ manifest }: CatalogueEntry) => kind === 'all' || manifest.kind === kind
  const shown = entries.filter((entry) => isOfKind(entry) && isMeant(entry, wanted))
  return (
    <>
      <label className={styles.search}>
        <Search size={16} />
        <input
          type="search"
          spellCheck={false}
          value={text}
          aria-label={say('discover.search')}
          placeholder={say('discover.search')}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <KindFilter chosen={kind} onChoose={setKind} />
      <p className={styles.hint}>{say(isSaved ? 'discover.saved' : 'discover.hint')}</p>
      <FoldingRows rows={shown} keyOf={({ manifest }) => manifest.identifier} gap={ROW_GAP}>
        {(entry) => <ListedCard entry={entry} />}
      </FoldingRows>
      <Fold gap={ROW_GAP}>
        {shown.length === 0 && <p className={styles.none}>{say('discover.noMatch')}</p>}
      </Fold>
    </>
  )
}
