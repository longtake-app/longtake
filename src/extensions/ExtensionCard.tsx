import { Download, FolderOpen, PanelRightOpen, Trash2 } from 'lucide-react'
import { createElement, useState } from 'react'

import { Button } from '../components/Button'
import { Switch } from '../components/Switch'
import { RuleFields } from '../effects/RuleFields'
import { engineStore } from '../engine/engineStore'
import { tell } from '../feedback/feedbackStore'
import { shownKeys } from '../keyboard/keyNames'
import { chooseWords, useWords } from '../language/words'
import { Fold } from '../movement/Fold'
import { PanelRow } from '../panels/PanelSection'
import { EXTENSION_PANEL, openPanel } from '../window/viewStore'
import styles from './ExtensionCard.module.css'
import { commandsOf, startCommand } from './extensionCommands'
import { extensionIcon } from './extensionIcons'
import { offerUpdate, sourceStore } from './extensionSources'
import {
  removeExtension,
  setExtensionEnabled,
  setUpdatesItself,
  showExtensionFolder,
} from './extensionStore'
import { ExtensionTile } from './ExtensionTile'
import type { Extension } from './extensionTypes'
import { PermissionList } from './PermissionList'
import { isWithdrawn } from './withdrawn'

/** The same as between the buttons in ExtensionCard.module.css. */
const BUTTON_GAP = 6

export function ExtensionCard({ extension }: { extension: Extension }) {
  const { say, language } = useWords()
  const [isOpen, setIsOpen] = useState(false)
  const { identifier, isEnabled, kind, source, author, version } = extension
  const isHarmful = sourceStore.use(({ catalogue }) => isWithdrawn(extension, catalogue))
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
        {!isHarmful && (
          <Switch label={name} isOn={isEnabled} onChange={(isOn) => void change(isOn)} />
        )}
      </div>
      <Fold>
        {isHarmful && (
          <p className={styles.harmful} role="alert">
            {say('extensions.withdrawn')}
          </p>
        )}
      </Fold>
      <p>{chooseWords(extension.description, language)}</p>
      <PermissionList manifest={extension} />
      <UpdateOffer identifier={identifier} />
      <CommandList extension={extension} />
      <div className={styles.fold} inert={!isOpen}>
        <div className={styles.actions}>
          {kind === 'effect' && !isHarmful && <RuleFields name={identifier} />}
          {extension.origin && !isHarmful && <UpdateChoice extension={extension} />}
          <Fold way="across" gap={BUTTON_GAP}>
            {kind === 'panel' && isEnabled && (
              <Button
                icon={PanelRightOpen}
                onPress={() => openPanel(`${EXTENSION_PANEL}${identifier}`)}
              >
                {say('extensions.open')}
              </Button>
            )}
          </Fold>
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

function CommandList({ extension }: { extension: Extension }) {
  const { language } = useWords()
  const isFilmOpen = engineStore.use((engine) => engine.isRunning)
  const commands = commandsOf(extension)
  return (
    <Fold>
      {commands.length > 0 && isFilmOpen && (
        <div className={styles.commands}>
          {commands.map((command) => (
            <button
              key={command.identifier}
              type="button"
              onClick={() => startCommand(extension, command)}
            >
              {createElement(extensionIcon(command.icon), { size: 16 })}
              <span>{chooseWords(command.name, language)}</span>
              {command.key && shownKeys(command.key).map((key) => <kbd key={key}>{key}</kbd>)}
            </button>
          ))}
        </div>
      )}
    </Fold>
  )
}

/** Ticked once, a newer version comes by itself, unless it wants more than this one may. */
function UpdateChoice({ extension }: { extension: Extension }) {
  const { say } = useWords()
  const hint = extension.kind === 'script' ? 'updates.itselfScript' : 'updates.itselfHint'
  return (
    <PanelRow label={say('updates.itself')} hint={say(hint)}>
      <Switch
        label={say('updates.itself')}
        isOn={extension.updatesItself}
        onChange={(isOn) => void setUpdatesItself(extension, isOn)}
      />
    </PanelRow>
  )
}

function UpdateOffer({ identifier }: { identifier: string }) {
  const { say } = useWords()
  const version = sourceStore.use((sources) => sources.updates?.versions[identifier])
  const problem = sourceStore.use((sources) => sources.updates?.problems[identifier])
  const isFetching = sourceStore.use((sources) => sources.fetching) === identifier
  return (
    <>
      <Fold>
        {problem && <p className={styles.unanswered}>{`${say('updates.noAnswer')}: ${problem}`}</p>}
      </Fold>
      <Fold>
        {!problem && version && (
          <div className={styles.update}>
            <span>{say('updates.version', { version })}</span>
            <Button
              icon={Download}
              isWorking={isFetching}
              onPress={() => void offerUpdate(identifier)}
            >
              {say(isFetching ? 'discover.fetching' : 'extensions.update')}
            </Button>
          </div>
        )}
      </Fold>
    </>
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
