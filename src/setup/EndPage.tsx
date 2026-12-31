import configuration from '../../config/setup.json'
import { Button } from '../components/Button'
import { joinNames } from '../components/joinNames'
import { chooseDefault, close, openProgram } from './choices'
import styles from './Page.module.css'
import { setupStore } from './setupStore'
import type { End } from './setupTypes'
import { isWord, useSetupWords } from './setupWords'
import { readFacts } from './work'

const NOTHING_TO_OPEN: End[] = ['uninstall', 'cancelled', 'kept']

export function EndPage({ end }: { end: End }) {
  const say = useSetupWords()
  const ownKinds = setupStore.use((state) => state.ownKinds)
  // When mpv could not be put in, the program itself still is.
  const words = end === 'engineFailed' ? 'withoutEngine' : end
  const other = `end.${words}.other`
  const isAboutKinds = end === 'choosing' || end === 'chosen'

  function pressMain() {
    if (end === 'asDefault') return chooseDefault()
    return NOTHING_TO_OPEN.includes(end) ? close() : openProgram()
  }

  return (
    <>
      <h1 className={styles.title}>{say(`end.${words}.title`)}</h1>
      <p className={styles.text}>{say(`end.${end}.text`)}</p>
      {isAboutKinds && (
        <ul className={styles.kinds}>
          {configuration.shownKinds.map((kind) => (
            <li key={kind} className={joinNames(ownKinds.includes(kind) && styles.ours)}>
              .{kind}
            </li>
          ))}
        </ul>
      )}
      <div className={styles.actions}>
        <Button look="main" onPress={() => void pressMain()}>
          {say(`end.${words}.main`)}
        </Button>
        {isWord(other) && (
          <Button onPress={() => void (end === 'asDefault' ? close() : readFacts())}>
            {say(other)}
          </Button>
        )}
      </div>
    </>
  )
}
