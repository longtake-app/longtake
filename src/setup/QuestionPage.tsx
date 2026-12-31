import { ArrowRight, RefreshCw, Trash2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { Button } from '../components/Button'
import { chooseFolder, close } from './choices'
import { InstallChoices } from './InstallChoices'
import { OptionRow } from './OptionRow'
import styles from './Page.module.css'
import { setupStore, showQuestion } from './setupStore'
import type { Question } from './setupTypes'
import { isWord, useSetupWords } from './setupWords'
import { begin } from './work'

/** What this PC has decides what is asked. */
export function QuestionPage({ question }: { question: Question }) {
  const say = useSetupWords()
  const facts = setupStore.use((state) => state.facts)
  const folder = setupStore.use((state) => state.folder)
  const failure = setupStore.use((state) => state.failure)
  const removesData = setupStore.use((state) => state.removesData)
  const sayIfThere = (name: string) => (isWord(name) ? say(name) : null)
  const note = sayIfThere(`${question}.note`)
  const main = sayIfThere(`${question}.main`)
  const other = sayIfThere(`${question}.other`)

  const goBack = () => facts && showQuestion(facts)
  const presses: Partial<Record<Question, [() => unknown, () => unknown]>> = {
    fresh: [() => begin(), () => chooseFolder(say('choose.folder'))],
    older: [() => begin(), close],
    newer: [close, () => begin()],
    uninstall: [() => begin(), close],
    running: [() => begin(true), goBack],
    failed: [goBack, goBack],
  }
  const [pressMain, pressOther] = presses[question] ?? [goBack, goBack]
  const reason =
    failure?.kind === 'notWritable' || failure?.kind === 'noRoom' ? failure.kind : 'text'

  return (
    <>
      <h1 className={styles.title}>{say(`${question}.title`)}</h1>
      <p className={styles.text}>
        {question === 'failed' ? say(`failed.${reason}`) : say(`${question}.text`)}
      </p>
      {question === 'fresh' && <InstallChoices />}
      {question === 'older' && facts && (
        <p className={styles.versions}>
          <b>{facts.installedVersion}</b>
          <ArrowRight size={22} />
          <b>{facts.version}</b>
        </p>
      )}
      {question === 'same' && <RepairOrRemove />}
      {question === 'uninstall' && (
        <OptionRow
          label={say('option.removeData')}
          isOn={removesData}
          onChange={(isOn) => setupStore.change({ removesData: isOn })}
        />
      )}
      {note && (
        <p className={styles.note} title={question === 'fresh' ? folder : undefined}>
          {note}
        </p>
      )}
      {main && (
        <div className={styles.actions}>
          <Button look="main" onPress={() => void pressMain()}>
            {main}
          </Button>
          {other && <Button onPress={() => void pressOther()}>{other}</Button>}
        </div>
      )}
    </>
  )
}

function RepairOrRemove() {
  const say = useSetupWords()
  const remove = () => {
    setupStore.change({ question: 'uninstall', kind: 'uninstall' })
  }
  const choices: [LucideIcon, string, string, () => void][] = [
    [RefreshCw, say('same.repair'), say('same.repairHint'), () => void begin()],
    [Trash2, say('same.uninstall'), say('same.uninstallHint'), remove],
  ]
  return (
    <div className={styles.cards}>
      {choices.map(([Icon, title, hint, press]) => (
        <button key={title} type="button" onClick={press}>
          <Icon size={22} strokeWidth={2} />
          <strong>{title}</strong>
          <small>{hint}</small>
        </button>
      ))}
    </div>
  )
}
