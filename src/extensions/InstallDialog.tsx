import { useEffect, useMemo, useRef, useState } from 'react'

import { Button } from '../components/Button'
import { chooseWords, useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { closeCandidate, offerProject, sourceStore, type Candidate } from './extensionSources'
import { extensionStore, installExtension } from './extensionStore'
import { ExtensionTile } from './ExtensionTile'
import styles from './InstallDialog.module.css'
import { PermissionList } from './PermissionList'

/** Shown before anything is copied: who made it, and what it will be able to do. */
export function InstallDialog({ candidate }: { candidate: Candidate }) {
  const { say, language } = useWords()
  const dialog = useRef<HTMLDialogElement>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const { source, manifest } = candidate
  const isFetching = sourceStore.use((sources) => sources.fetching) !== null
  const [isAdding, setIsAdding] = useState(false)
  const name = chooseWords(manifest.name, language)
  const isScript = manifest.kind === 'script'
  const asksForNothing = manifest.kind === 'panel' && manifest.permissions.length === 0
  const earlier = useHeldBefore(manifest.identifier)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  async function add() {
    setIsAdding(true)
    try {
      await installExtension(source, manifest.identifier)
      dialog.current?.close()
    } catch (reason) {
      setProblem(String(reason))
      setIsAdding(false)
    }
  }

  /** Forgotten only when it can no longer be seen. */
  async function forget() {
    const movements = dialog.current?.getAnimations() ?? []
    await Promise.allSettled(movements.map((each) => each.finished))
    closeCandidate()
  }

  return (
    <dialog ref={dialog} className={styles.dialog} onClose={() => void forget()}>
      <div className={styles.head}>
        <ExtensionTile manifest={manifest} />
        <div>
          <h2>{say(earlier ? 'extensions.askNewer' : 'extensions.askTitle', { name })}</h2>
          <span>
            {[say('extensions.by', { author: manifest.author }), manifest.version].join('  ·  ')}
          </span>
        </div>
      </div>
      <p>{chooseWords(manifest.description, language)}</p>
      <ProjectChoice candidate={candidate} />
      {earlier && <p>{say('extensions.askReplace', { version: earlier.version })}</p>}
      <div className={styles.rights} data-grave={isScript}>
        {isScript ? (
          <p>{say('extensions.askScript')}</p>
        ) : (
          <>
            <h3>{say(asksForNothing ? 'extensions.askNothing' : 'extensions.askWants')}</h3>
            <PermissionList manifest={manifest} />
          </>
        )}
      </div>
      <Fold>
        {problem && <p className={styles.problem}>{`${say('extensions.failed')}: ${problem}`}</p>}
      </Fold>
      <div className={styles.actions}>
        <Button look="quiet" onPress={() => dialog.current?.close()}>
          {say('extensions.askCancel')}
        </Button>
        <Button look="main" isWorking={isFetching || isAdding} hasFailed onPress={() => void add()}>
          {say(earlier ? 'extensions.askReplaceNow' : 'extensions.askAdd')}
        </Button>
      </div>
    </dialog>
  )
}

/** As it was when the question came up: what is put in now must not change the question itself. */
function useHeldBefore(identifier: string) {
  return useMemo(
    () => extensionStore.read().extensions.find((each) => each.identifier === identifier),
    [identifier],
  )
}

/** A project that was not made for this player can hold several, and only a person knows which. */
function ProjectChoice({ candidate }: { candidate: Candidate }) {
  const { say } = useWords()
  const { project, choices, chosen } = candidate
  const isFetching = sourceStore.use((sources) => sources.fetching) !== null
  if (!project || choices.length < 2) return null
  return (
    <fieldset className={styles.choices} disabled={isFetching}>
      <legend>{say('extensions.askWhich')}</legend>
      <div>
        {choices.map((file) => (
          <label key={file}>
            <input
              type="radio"
              name="project-choice"
              checked={file === (chosen ?? choices[0])}
              onChange={() => void offerProject(project, file)}
            />
            <span>{file}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
