import { ArrowRight } from 'lucide-react'

import { Button } from '../components/Button'
import { useWords } from '../language/words'
import { LanguageOrders } from '../settings/PreferredLanguages'
import { changeSettings } from '../settings/settingsStore'
import { UpdateMode } from '../settings/UpdateSection'
import styles from './FirstChoices.module.css'
import { PanelButtons } from './PanelButtons'
import welcome from './WelcomePage.module.css'

/** Once, on the first day. Nobody has to answer: a film that is dropped here plays at once. */
export function FirstChoices() {
  const { say } = useWords()
  return (
    <header className={welcome.greeting}>
      <h1>{say('welcome.first')}</h1>
      <p>{say('welcome.firstHint')}</p>
      <div className={styles.choices}>
        <section>
          <h2>{say('settings.languages')}</h2>
          <small>{say('settings.languagesHint')}</small>
          <LanguageOrders />
        </section>
        <section>
          <h2>{say('updates.title')}</h2>
          <UpdateMode />
        </section>
      </div>
      <div className={welcome.actions}>
        <Button
          icon={ArrowRight}
          look="main"
          onPress={() => void changeSettings({ isSetUp: true })}
        >
          {say('welcome.firstDone')}
        </Button>
        <PanelButtons />
      </div>
    </header>
  )
}
