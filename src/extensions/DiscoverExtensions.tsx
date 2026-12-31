import { Download, ExternalLink } from 'lucide-react'

import { AddressField } from '../components/AddressField'
import { Button } from '../components/Button'
import { useWords } from '../language/words'
import styles from './DiscoverExtensions.module.css'
import { offerProject, openWebsite, sourceStore } from './extensionSources'
import { ListedCard } from './ListedCard'

/** What can be added: a list that was looked through, and any project on GitHub. */
export function DiscoverExtensions() {
  const { say } = useWords()
  const catalogue = sourceStore.use((sources) => sources.catalogue)
  return (
    <>
      <p className={styles.hint}>{say('discover.hint')}</p>
      {catalogue?.entries.map((entry) => (
        <ListedCard key={entry.manifest.identifier} entry={entry} />
      ))}
      <ProjectField />
      <section className={styles.more}>
        <h3>{say('discover.more')}</h3>
        <div>
          {catalogue?.moreSources.map(({ name, address }) => (
            <Button key={address} icon={ExternalLink} onPress={() => void openWebsite(address)}>
              {name}
            </Button>
          ))}
        </div>
      </section>
    </>
  )
}

function ProjectField() {
  const { say } = useWords()
  const isFetching = sourceStore.use((sources) => sources.fetching) !== null
  return (
    <section className={styles.project}>
      <h3>{say('discover.project')}</h3>
      <p>{say('discover.projectHint')}</p>
      <AddressField
        label={say('discover.project')}
        placeholder={say('discover.example')}
        icon={Download}
        buttonText={say(isFetching ? 'discover.fetching' : 'discover.fetch')}
        isWorking={isFetching}
        onGive={(address) => void offerProject(address)}
      />
    </section>
  )
}
