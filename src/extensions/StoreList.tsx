import { useEffect, useState } from 'react'

import { SearchField } from '../components/SearchField'
import { useWords } from '../language/words'
import { Fold, FoldingRows } from '../movement/Fold'
import styles from './DiscoverExtensions.module.css'
import { renewCatalogue, sourceStore, type CatalogueEntry } from './extensionSources'
import { KindFilter, type ShownKind } from './KindFilter'
import { ListedCard } from './ListedCard'
import { isMeant } from './isMeant'

/** The same as between the rows in ExtensionsPanel.module.css. */
const ROW_GAP = 10
const NONE: CatalogueEntry[] = []

/** Everything of the store. It is asked for what is new each time somebody comes to look. */
export function StoreList() {
  const { say } = useWords()
  const entries = sourceStore.use(({ catalogue }) => catalogue?.entries ?? NONE)
  const isSaved = sourceStore.use((sources) => sources.isSaved)
  const [kind, setKind] = useState<ShownKind>('all')
  const [text, setText] = useState('')
  useEffect(() => void renewCatalogue(), [])
  const isOfKind = ({ manifest }: CatalogueEntry) => kind === 'all' || manifest.kind === kind
  const shown = entries.filter((entry) => isOfKind(entry) && isMeant(entry.manifest, text))
  return (
    <>
      <SearchField label={say('discover.search')} text={text} onChange={setText} />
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
