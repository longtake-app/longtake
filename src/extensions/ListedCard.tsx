import { Download, ExternalLink } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'

import { Button } from '../components/Button'
import { DrawnCheck } from '../components/DrawnCheck'
import { IconButton } from '../components/IconButton'
import { chooseWords, useWords } from '../language/words'
import { fading } from '../movement/movement'
import styles from './ExtensionCard.module.css'
import { offerListed, openWebsite, sourceStore, type CatalogueEntry } from './extensionSources'
import { extensionStore } from './extensionStore'
import { ExtensionTile } from './ExtensionTile'
import { PictureStrip } from './PictureStrip'
import { PermissionList } from './PermissionList'
import { PersonalNote } from './PersonalNote'

/** One of the list: who made it, what it does and may do, and whether it is there already. */
export function ListedCard({ entry: { manifest, licence, pictures } }: { entry: CatalogueEntry }) {
  const { say, language } = useWords()
  const { identifier, website } = manifest
  const isFetching = sourceStore.use((sources) => sources.fetching) === identifier
  const held = extensionStore.use((store) =>
    store.extensions.find((each) => each.identifier === identifier),
  )
  const isNewest = held?.version === manifest.version
  const addOrUpdate = held ? 'extensions.update' : 'extensions.askAdd'
  return (
    <article className={styles.card}>
      <div className={styles.head}>
        <ExtensionTile manifest={manifest} />
        <span className={styles.words}>
          <strong>{chooseWords(manifest.name, language)}</strong>
          <span>{[manifest.author, manifest.version, licence].join('  ·  ')}</span>
        </span>
        {website && (
          <IconButton
            icon={ExternalLink}
            size="small"
            side="left"
            label={say('extensions.website')}
            onPress={() => void openWebsite(website)}
          />
        )}
      </div>
      <PictureStrip pictures={pictures} />
      <p>{chooseWords(manifest.description, language)}</p>
      <PersonalNote manifest={manifest} />
      <div className={styles.foot}>
        <PermissionList manifest={manifest} />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={isNewest ? 'held' : 'button'} className={styles.answer} {...fading}>
            {isNewest ? (
              <span className={styles.held}>
                <DrawnCheck size={16} />
                {say('discover.held')}
              </span>
            ) : (
              <Button
                icon={Download}
                isWorking={isFetching}
                onPress={() => void offerListed(identifier)}
              >
                {say(isFetching ? 'discover.fetching' : addOrUpdate)}
              </Button>
            )}
          </motion.span>
        </AnimatePresence>
      </div>
    </article>
  )
}
