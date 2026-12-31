import { Download, RefreshCw, RotateCw } from 'lucide-react'

import { Button } from '../components/Button'
import { Choice } from '../components/Choice'
import { useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { PanelRow } from '../panels/PanelSection'
import { programStore } from './programStore'
import {
  fetchProgram,
  forgetWhatWasFound,
  lookForProgram,
  programUpdateStore,
  restartIntoUpdate,
} from './programUpdate'
import { SettingSwitch } from './SettingSwitch'
import { changeSettings, settingsStore } from './settingsStore'
import styles from './SettingsPanel.module.css'

const channels = ['stable', 'beta'] as const

/** New versions of this program. Only a copy that was installed can be renewed. */
export function ProgramUpdateRows() {
  const { say } = useWords()
  const renewsItself = programStore.use((program) => program.renewsItself)
  const channel = settingsStore.use((settings) => settings.updateChannel)
  if (!renewsItself) return null
  const choose = async (updateChannel: (typeof channels)[number]) => {
    forgetWhatWasFound()
    await changeSettings({ updateChannel })
  }
  return (
    <>
      <ProgramRow />
      <SettingSwitch
        name="updatesProgramItself"
        label="updates.programItself"
        hint="updates.programItselfHint"
      />
      <div className={styles.block}>
        <span>{say('updates.channel')}</span>
        <Choice
          label={say('updates.channel')}
          options={channels.map((value) => ({ value, text: say(`updates.channel.${value}`) }))}
          chosen={channel}
          onChoose={(value) => void choose(value)}
        />
        <small>{say('updates.channelHint')}</small>
      </div>
    </>
  )
}

function ProgramRow() {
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
