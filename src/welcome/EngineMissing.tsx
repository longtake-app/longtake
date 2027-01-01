import { Download, FileSearch } from 'lucide-react'

import engineConfiguration from '../../config/engine.json'
import { Button } from '../components/Button'
import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { addEngine, engineUpdateStore } from '../settings/engineUpdate'
import { chooseEngine } from '../settings/SettingsPanel'
import { PanelButtons } from './PanelButtons'
import styles from './WelcomePage.module.css'

const INSTALL_COMMAND = `winget install ${engineConfiguration.updates.package}`

/** One press puts mpv in. Only when that fails is there something to read and to type. */
export function EngineMissing() {
  const { say } = useWords()
  const { isWorking, problem } = engineUpdateStore.use((store) => store)
  return (
    <header className={styles.greeting}>
      <h1>{say('welcome.noEngine')}</h1>
      <p>{say('welcome.noEngineHint')}</p>
      <div className={styles.actions}>
        <Button
          icon={Download}
          look="main"
          isWorking={isWorking}
          hasFailed={problem !== null}
          onPress={() => void addEngine()}
        >
          {say(isWorking ? 'updates.engineInstalling' : 'welcome.installEngine')}
        </Button>
        <Button
          icon={FileSearch}
          isDisabled={isWorking}
          onPress={() => void chooseEngine(say('welcome.chooseEngine'))}
        >
          {say('welcome.chooseEngine')}
        </Button>
        <PanelButtons />
      </div>
      <Fold>
        {problem && (
          <div className={styles.problem} role="alert">
            <p>{problem}</p>
            <code className={styles.command}>{INSTALL_COMMAND}</code>
          </div>
        )}
      </Fold>
    </header>
  )
}
