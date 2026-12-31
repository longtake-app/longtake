import { FolderOpen, PanelRightOpen, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { Button } from '../components/Button'
import { Switch } from '../components/Switch'
import { tell } from '../feedback/feedbackStore'
import { chooseWords, useWords } from '../language/words'
import { EXTENSION_PANEL, openPanel } from '../window/viewStore'
import styles from './ExtensionCard.module.css'
import { extensionIcon } from './extensionIcons'
import { removeExtension, setExtensionEnabled, showExtensionFolder } from './extensionStore'
import { ExtensionTile } from './ExtensionTile'
import type { Extension } from './extensionTypes'
import { PermissionList } from './PermissionList'

export function ExtensionCard({ extension }: { extension: Extension }) {
  const { say, language } = useWords()
  const [isOpen, setIsOpen] = useState(false)
  const { identifier, isEnabled, kind, source, author, version } = extension
  const name = chooseWords(extension.name, language)
  const isInstalled = source === 'installed'
  const origin = isInstalled ? say('extensions.by', { author }) : say(`extensions.${source}`)

  async function change(isOn: boolean) {
    await setExtensionEnabled(extension, isOn)
    const icon = extensionIcon(extension.icon)
    tell(say(isOn ? 'extensions.on' : 'extensions.off', { name }), { icon })
  }

  return (
    <article className={styles.card} data-open={isOpen}>
      <div className={styles.head}>
        <button
          type="button"
          className={styles.opener}
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        >
          <ExtensionTile manifest={extension} isLit={isEnabled} />
          <span className={styles.words}>
            <strong>{name}</strong>
            <span>{[origin, version].filter(Boolean).join('  ·  ')}</span>
          </span>
        </button>
        <Switch label={name} isOn={isEnabled} onChange={(isOn) => void change(isOn)} />
      </div>
      <p>{chooseWords(extension.description, language)}</p>
      <PermissionList manifest={extension} />
      <div className={styles.fold} inert={!isOpen}>
        <div className={styles.actions}>
          {kind === 'panel' && isEnabled && (
            <Button
              icon={PanelRightOpen}
              onPress={() => openPanel(`${EXTENSION_PANEL}${identifier}`)}
            >
              {say('extensions.open')}
            </Button>
          )}
          <Button
            icon={FolderOpen}
            look="quiet"
            onPress={() => void showExtensionFolder(extension)}
          >
            {say('extensions.showFolder')}
          </Button>
          {source === 'installed' && <RemoveButton extension={extension} />}
        </div>
      </div>
    </article>
  )
}

/** Asks in its own place: the second press on the same button removes. */
function RemoveButton({ extension }: { extension: Extension }) {
  const { say } = useWords()
  const [isAsking, setIsAsking] = useState(false)
  return (
    <span onPointerLeave={() => setIsAsking(false)}>
      <Button
        icon={Trash2}
        look={isAsking ? 'danger' : 'quiet'}
        onPress={() => (isAsking ? void removeExtension(extension) : setIsAsking(true))}
      >
        {say(isAsking ? 'extensions.reallyRemove' : 'extensions.remove')}
      </Button>
    </span>
  )
}
