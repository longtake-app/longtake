import { Download, ExternalLink } from 'lucide-react'
import { useState, type FormEvent } from 'react'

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
  const [address, setAddress] = useState('')
  const fetching = sourceStore.use((sources) => sources.fetching)
  const isFetching = fetching !== null && fetching === address

  function fetch(event: FormEvent) {
    event.preventDefault()
    if (address.trim()) void offerProject(address)
  }

  return (
    <form className={styles.project} onSubmit={fetch}>
      <h3>{say('discover.project')}</h3>
      <p>{say('discover.projectHint')}</p>
      <div>
        <input
          type="text"
          spellCheck={false}
          value={address}
          aria-label={say('discover.project')}
          placeholder={say('discover.example')}
          onChange={(event) => setAddress(event.target.value)}
        />
        <Button
          icon={Download}
          isDisabled={fetching !== null || !address.trim()}
          onPress={() => void offerProject(address)}
        >
          {say(isFetching ? 'discover.fetching' : 'discover.fetch')}
        </Button>
      </div>
    </form>
  )
}
