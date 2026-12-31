import { useEffect, useRef, useState } from 'react'

import { Button } from '../components/Button'
import { chooseWords, useWords } from '../language/words'
import { extensionStore, installExtension } from './extensionStore'
import { ExtensionTile } from './ExtensionTile'
import type { ExtensionManifest } from './extensionTypes'
import styles from './InstallDialog.module.css'
import { PermissionList } from './PermissionList'

export interface Candidate {
  source: string
  manifest: ExtensionManifest
}

interface InstallDialogProperties {
  candidate: Candidate
  onClose: () => void
}

/** Shown before anything is copied: who made it, and what it will be able to do. */
export function InstallDialog({ candidate, onClose }: InstallDialogProperties) {
  const { say, language } = useWords()
  const dialog = useRef<HTMLDialogElement>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const { source, manifest } = candidate
  const name = chooseWords(manifest.name, language)
  const isScript = manifest.kind === 'script'
  const asksForNothing = manifest.kind === 'panel' && manifest.permissions.length === 0
  const earlier = extensionStore.use((store) =>
    store.extensions.find((each) => each.identifier === manifest.identifier),
  )
  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  async function add() {
    try {
      await installExtension(source, manifest.identifier)
      onClose()
    } catch (reason) {
      setProblem(String(reason))
    }
  }

  return (
    <dialog ref={dialog} className={styles.dialog} onClose={onClose}>
      <div className={styles.head}>
        <ExtensionTile manifest={manifest} />
        <div>
          <h2>{say('extensions.askTitle', { name })}</h2>
          <span>
            {[say('extensions.by', { author: manifest.author }), manifest.version].join('  ·  ')}
          </span>
        </div>
      </div>
      <p>{chooseWords(manifest.description, language)}</p>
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
      {problem && <p className={styles.problem}>{`${say('extensions.failed')}: ${problem}`}</p>}
      <div className={styles.actions}>
        <Button look="quiet" onPress={() => dialog.current?.close()}>
          {say('extensions.askCancel')}
        </Button>
        <Button look="main" onPress={() => void add()}>
          {say('extensions.askAdd')}
        </Button>
      </div>
    </dialog>
  )
}
