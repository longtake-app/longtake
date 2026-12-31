import { chooseEngine, openPage } from './choices'
import { DrawnCheck } from '../components/DrawnCheck'
import { OptionRow } from './OptionRow'
import styles from './Page.module.css'
import { setupStore } from './setupStore'
import { useSetupWords } from './setupWords'

export function InstallChoices() {
  const say = useSetupWords()
  const wantsShortcut = setupStore.use((state) => state.wantsShortcut)
  const wantsDefault = setupStore.use((state) => state.wantsDefault)
  return (
    <>
      <EngineChoice />
      <OptionRow
        label={say('option.shortcut')}
        isOn={wantsShortcut}
        onChange={(isOn) => setupStore.change({ wantsShortcut: isOn })}
      />
      <OptionRow
        label={say('option.default')}
        isOn={wantsDefault}
        onChange={(isOn) => setupStore.change({ wantsDefault: isOn })}
      />
    </>
  )
}

/** Without mpv nothing plays: it is there, comes along, or somebody shows where it is. */
function EngineChoice() {
  const say = useSetupWords()
  const facts = setupStore.use((state) => state.facts)
  const enginePath = setupStore.use((state) => state.enginePath)
  const wantsEngine = setupStore.use((state) => state.wantsEngine)
  if (facts?.hasEngine || enginePath) {
    return (
      <div className={styles.engine} title={enginePath ?? undefined}>
        <span className={styles.found}>
          <DrawnCheck />
          {say('engine.found')}
        </span>
      </div>
    )
  }
  const locate = (
    <button
      type="button"
      className={styles.link}
      onClick={() => void chooseEngine(say('choose.engine'))}
    >
      {say('engine.locate')}
    </button>
  )
  const page = (name: 'source' | 'download') => (
    <button type="button" className={styles.link} onClick={() => void openPage(name)}>
      {say(name === 'source' ? 'engine.source' : 'engine.page')}
    </button>
  )
  if (!facts?.canAddEngine) {
    return (
      <div className={styles.engine}>
        <small className={styles.byHand}>{say('engine.byHand')}</small>
        {page('download')}
        {locate}
      </div>
    )
  }
  return (
    <div className={styles.engine}>
      <OptionRow
        label={say('engine.title')}
        isOn={wantsEngine}
        onChange={(isOn) => setupStore.change({ wantsEngine: isOn })}
      />
      {locate}
      <small className={styles.hint}>
        {say('engine.hint')} {page('source')}
      </small>
    </div>
  )
}
