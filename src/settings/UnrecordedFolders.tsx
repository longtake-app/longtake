import { FolderList } from '../components/FolderList'
import { useWords } from '../language/words'
import { readHistory } from '../welcome/historyStore'
import { Block } from './Block'
import { changeSettings, settingsStore } from './settingsStore'

async function change(unrecordedFolders: string[]) {
  await changeSettings({ unrecordedFolders })
  await readHistory()
}

/** What is watched in these folders is not remembered. */
export function UnrecordedFolders() {
  const { say } = useWords()
  const folders = settingsStore.use((settings) => settings.unrecordedFolders)
  return (
    <Block label={say('settings.unrecorded')} hint={say('settings.unrecordedHint')}>
      <FolderList folders={folders} onChange={(next) => void change(next)} />
    </Block>
  )
}
