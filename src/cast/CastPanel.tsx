import { Cast, RefreshCw, Square, Tv } from 'lucide-react'
import { useEffect } from 'react'

import { Button } from '../components/Button'
import { useWords } from '../language/words'
import { PanelSection } from '../panels/PanelSection'
import styles from './CastPanel.module.css'
import { beginCast, castStore, findTelevisions, stopCast } from './castStore'

export function CastPanel() {
  const { say } = useWords()
  const { television, televisions, isSearching, hasSearched, problem } = castStore.use(
    (cast) => cast,
  )
  useEffect(() => void findTelevisions(), [])
  return (
    <PanelSection title={say('cast.title')} hint={say('cast.hint')}>
      <div className={styles.list}>
        {televisions.map((each) => {
          const isChosen = each.identifier === television?.identifier
          return (
            <button
              key={each.identifier}
              type="button"
              aria-pressed={isChosen}
              onClick={() => void (isChosen ? stopCast() : beginCast(each))}
            >
              <Tv size={20} strokeWidth={1.9} />
              <span>
                <strong>{each.name}</strong>
                <small>{isChosen ? say('cast.playingHere') : each.model}</small>
              </span>
              {isChosen ? <Square size={16} fill="currentColor" /> : <Cast size={17} />}
            </button>
          )
        })}
      </div>
      {hasSearched && !isSearching && televisions.length === 0 && (
        <p className={styles.none}>{say('cast.none')}</p>
      )}
      {problem && (
        <p className={styles.problem} role="alert">
          {`${say('cast.failed')}: ${problem}`}
        </p>
      )}
      <Button icon={RefreshCw} isDisabled={isSearching} onPress={() => void findTelevisions()}>
        {say(isSearching ? 'cast.searching' : 'cast.search')}
      </Button>
      <p className={styles.note}>{say('cast.firewall')}</p>
    </PanelSection>
  )
}
