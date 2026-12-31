import {
  Blocks,
  Cast,
  ListVideo,
  MessageSquareText,
  MonitorPlay,
  Settings,
  X,
  type LucideIcon,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import type { ComponentType } from 'react'

import { CastPanel } from '../cast/CastPanel'
import { Guarded } from '../components/Guarded'
import { IconButton } from '../components/IconButton'
import { engineStore } from '../engine/engineStore'
import { extensionIcon } from '../extensions/extensionIcons'
import { extensionStore } from '../extensions/extensionStore'
import { ExtensionFrame } from '../extensions/ExtensionFrame'
import { ExtensionsPanel } from '../extensions/ExtensionsPanel'
import type { Extension } from '../extensions/extensionTypes'
import { chooseWords, useWords, type WordName } from '../language/words'
import { SettingsPanel } from '../settings/SettingsPanel'
import {
  closePanel,
  EXTENSION_PANEL,
  openPanel,
  viewStore,
  type OpenPanel,
  type PanelName,
} from '../window/viewStore'
import { PicturePanel } from './PicturePanel'
import { QueuePanel } from './QueuePanel'
import { panelGlide } from './panelGlide'
import styles from './SidePanel.module.css'
import { TracksPanel } from './TracksPanel'

interface PanelEntry {
  icon: LucideIcon
  label: WordName
  content: ComponentType
  needsFilm: boolean
}

const entries: Record<PanelName, PanelEntry> = {
  tracks: {
    icon: MessageSquareText,
    label: 'control.tracks',
    content: TracksPanel,
    needsFilm: true,
  },
  picture: { icon: MonitorPlay, label: 'control.picture', content: PicturePanel, needsFilm: true },
  queue: { icon: ListVideo, label: 'control.queue', content: QueuePanel, needsFilm: true },
  cast: { icon: Cast, label: 'control.cast', content: CastPanel, needsFilm: true },
  extensions: {
    icon: Blocks,
    label: 'control.extensions',
    content: ExtensionsPanel,
    needsFilm: false,
  },
  settings: { icon: Settings, label: 'control.settings', content: SettingsPanel, needsFilm: false },
}

const names = Object.keys(entries) as PanelName[]
const isOpenAs = (panel: OpenPanel, { identifier }: Extension) =>
  panel === `${EXTENSION_PANEL}${identifier}`

export function SidePanel() {
  const panel = viewStore.use((view) => view.panel)
  return (
    <AnimatePresence>
      {panel && (
        <motion.aside
          className={styles.panel}
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={panelGlide}
        >
          <PanelContent panel={panel} />
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

function PanelContent({ panel }: { panel: OpenPanel }) {
  const { say, language } = useWords()
  const extensions = extensionStore.use((store) => store.extensions)
  const extension = extensions.find((each) => isOpenAs(panel, each))
  const entry = entries[panel as PanelName] as PanelEntry | undefined
  const title = extension ? chooseWords(extension.name, language) : entry && say(entry.label)
  const Content = entry?.content
  return (
    <>
      <header className={styles.header}>
        <h2>{title}</h2>
        <IconButton
          icon={X}
          size="small"
          side="below"
          label={say('panel.close')}
          action="goBack"
          onPress={closePanel}
        />
      </header>
      <PanelTabs panel={panel} />
      {extension ? (
        <ExtensionFrame key={extension.identifier} extension={extension} />
      ) : (
        <div key={panel} className={styles.content}>
          <Guarded instead={<p>{say('panel.broken')}</p>}>{Content && <Content />}</Guarded>
        </div>
      )}
    </>
  )
}

function PanelTabs({ panel }: { panel: OpenPanel }) {
  const { say, language } = useWords()
  const hasFilm = engineStore.use((engine) => engine.isRunning)
  const extensions = extensionStore.use((store) => store.extensions)
  const added = extensions.filter((each) => each.kind === 'panel' && each.isEnabled)
  return (
    <nav className={styles.tabs}>
      {names
        .filter((name) => hasFilm || !entries[name].needsFilm)
        .map((name) => (
          <IconButton
            key={name}
            icon={entries[name].icon}
            size="small"
            side="below"
            label={say(entries[name].label)}
            isOn={panel === name}
            onPress={() => openPanel(name)}
          />
        ))}
      {added.length > 0 && <span className={styles.divider} />}
      {added.map((extension) => (
        <IconButton
          key={extension.identifier}
          icon={extensionIcon(extension.icon)}
          size="small"
          side="below"
          label={chooseWords(extension.name, language)}
          isOn={isOpenAs(panel, extension)}
          onPress={() => openPanel(`${EXTENSION_PANEL}${extension.identifier}`)}
        />
      ))}
    </nav>
  )
}
