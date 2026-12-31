import { FileSearch } from 'lucide-react'

import engineConfiguration from '../../config/engine.json'
import { Button } from '../components/Button'
import { useWords } from '../language/words'
import { chooseEngine } from '../settings/SettingsPanel'
import styles from './WelcomePage.module.css'

const INSTALL_COMMAND = `winget install ${engineConfiguration.updates.package}`

export function EngineMissing() {
  const { say } = useWords()
  return (
    <header className={styles.greeting}>
      <h1>{say('welcome.noEngine')}</h1>
      <p>{say('welcome.noEngineHint')}</p>
      <code className={styles.command}>{INSTALL_COMMAND}</code>
      <div className={styles.actions}>
        <Button
          icon={FileSearch}
          look="main"
          onPress={() => void chooseEngine(say('welcome.chooseEngine'))}
        >
          {say('welcome.chooseEngine')}
        </Button>
      </div>
    </header>
  )
}
