import { Download, RefreshCw, RotateCw } from 'lucide-react'

import { Button } from '../components/Button'
import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { PanelRow } from '../panels/PanelSection'
import { programStore } from './programStore'
import {
  fetchProgram,
  lookForProgram,
  programUpdateStore,
  restartIntoUpdate,
} from './programUpdate'
import styles from './SettingsPanel.module.css'

/** This program: which version it is, and the way to a newer one. */
export function ProgramRow() {
  const { say } = useWords()
  const version = programStore.use((program) => program.version)
  const { found, isReady, isWorking, share, problem } = programUpdateStore.use((store) => store)
  const isNewer = found?.isNewer === true
  const newest = found?.newest ?? ''
  const news = isNewer ? say('updates.version', { version: newest }) : say('updates.engineNewest')
  const ready = say('updates.programReady', { version: newest })
  const [icon, usual, working, press] = isReady
    ? ([RotateCw, 'updates.programRestart', 'updates.programRestart', restartIntoUpdate] as const)
    : isNewer
      ? ([Download, 'updates.programDownload', 'updates.programDownloading', fetchProgram] as const)
      : ([RefreshCw, 'updates.check', 'updates.checking', lookForProgram] as const)
  return (
    <>
      <PanelRow
        label={say('updates.program', { version })}
        hint={isReady ? ready : found ? news : undefined}
      >
        <Button
          icon={icon}
          isWorking={isWorking}
          share={share}
          hasFailed={problem !== null}
          onPress={() => void press()}
        >
          {say(isWorking ? working : usual)}
        </Button>
      </PanelRow>
      <Fold>
        {problem && (
          <p className={styles.problem} role="alert">
            {problem}
          </p>
        )}
      </Fold>
    </>
  )
}
