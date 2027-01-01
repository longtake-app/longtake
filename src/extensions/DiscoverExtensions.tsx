import { Download, ExternalLink } from 'lucide-react'

import { AddressField } from '../components/AddressField'
import { Button } from '../components/Button'
import { useWords } from '../language/words'
import { programStore } from '../settings/programStore'
import { ReportButton } from '../settings/ReportButton'
import styles from './DiscoverExtensions.module.css'
import { offerProject, openWebsite, sourceStore } from './extensionSources'
import { StoreList } from './StoreList'

/**
 * What can be added: the store, and any project on GitHub. The Microsoft Store wants programs that
 * fetch nothing nobody has looked at, and a way to report what is wrong with an extension.
 */
export function DiscoverExtensions() {
  const { say } = useWords()
  const catalogue = sourceStore.use((sources) => sources.catalogue)
  const isFromStore = programStore.use((program) => program.isFromStore)
  if (isFromStore) {
    return (
      <>
        <StoreList />
        <section className={styles.more}>
          <ReportButton />
        </section>
      </>
    )
  }
  return (
    <>
      <StoreList />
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
        buttonText={say('discover.fetch')}
        isWorking={isFetching}
        leadsOn
        onGive={(address) => void offerProject(address)}
      />
    </section>
  )
}
