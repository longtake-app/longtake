import {
  Blocks,
  Cast,
  ListVideo,
  MessageSquareText,
  MonitorPlay,
  Settings,
  Smartphone,
  X,
  type LucideIcon,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState, type ComponentType } from 'react'

import { CastPanel } from '../cast/CastPanel'
import { Guarded } from '../components/Guarded'
import { IconButton } from '../components/IconButton'
import { engineStore } from '../engine/engineStore'
import { extensionStore } from '../extensions/extensionStore'
import { ExtensionFrame } from '../extensions/ExtensionFrame'
import { ExtensionsPanel } from '../extensions/ExtensionsPanel'
import { chooseWords, useWords, type WordName } from '../language/words'
import { fading } from '../movement/movement'
import { Turn } from '../movement/Turn'
import { SettingsPanel } from '../settings/SettingsPanel'
import { closePanel, panelOf, viewStore, type OpenPanel, type PanelName } from '../window/viewStore'
import { PanelPage } from './PanelPage'
import { PanelMemory } from './panelMemory'
import { PanelTabs } from './PanelTabs'
import { PhonePanel } from '../phone/PhonePanel'
import { PicturePanel } from './PicturePanel'
import { QueuePanel } from './QueuePanel'
import { panelGlide } from './panelGlide'
import styles from './SidePanel.module.css'
import { TracksPanel } from './TracksPanel'

interface PanelEntry {
  icon: LucideIcon
  label: WordName
  /** For the row of signs, where the label is too long. */
  short?: WordName
  content: ComponentType
  needsFilm: boolean
  /** It has pages of its own, and each of them scrolls by itself. */
  hasPages?: boolean
}

const entries: Record<PanelName, PanelEntry> = {
  tracks: {
    icon: MessageSquareText,
    label: 'control.tracks',
    short: 'tracks.sound',
    content: TracksPanel,
    needsFilm: true,
    hasPages: true,
  },
  picture: { icon: MonitorPlay, label: 'control.picture', content: PicturePanel, needsFilm: true },
  queue: { icon: ListVideo, label: 'control.queue', content: QueuePanel, needsFilm: true },
  cast: {
    icon: Cast,
    label: 'control.cast',
    short: 'control.castShort',
    content: CastPanel,
    needsFilm: true,
  },
  phone: {
    icon: Smartphone,
    label: 'phone.title',
    short: 'phone.short',
    content: PhonePanel,
    needsFilm: false,
  },
  extensions: {
    icon: Blocks,
    label: 'control.extensions',
    content: ExtensionsPanel,
    needsFilm: false,
    hasPages: true,
  },
  settings: {
    icon: Settings,
    label: 'control.settings',
    content: SettingsPanel,
    needsFilm: false,
    hasPages: true,
  },
}

const names = Object.keys(entries) as PanelName[]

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
  const [memory] = useState(() => new Map<string, unknown>())
  const extensions = extensionStore.use((store) => store.extensions)
  const extension = extensions.find((each) => panelOf(each.identifier) === panel)
  const hasFilm = engineStore.use((engine) => engine.isRunning)
  const own = names
    .filter((name) => hasFilm || !entries[name].needsFilm)
    .map((name) => {
      const { icon, label, short = label } = entries[name]
      return { name, icon, label: say(label), short: say(short) }
    })
  const entry = entries[panel as PanelName] as PanelEntry | undefined
  const title = extension ? chooseWords(extension.name, language) : entry && say(entry.label)
  return (
    <PanelMemory value={memory}>
      <header className={styles.header}>
        <h2>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={title} {...fading}>
              {title}
            </motion.span>
          </AnimatePresence>
        </h2>
        <IconButton
          icon={X}
          size="small"
          side="below"
          label={say('panel.close')}
          action="goBack"
          onPress={closePanel}
        />
      </header>
      <PanelTabs panel={panel} own={own} />
      <Turn page={panel} pages={[...names, ...extensions.map((each) => panelOf(each.identifier))]}>
        {extension ? <ExtensionFrame extension={extension} /> : entry && <OwnPanel {...entry} />}
      </Turn>
    </PanelMemory>
  )
}

function OwnPanel({ label, content: Content, hasPages }: PanelEntry) {
  const { say } = useWords()
  const content = (
    <Guarded instead={<p className={styles.broken}>{say('panel.broken')}</p>}>
      <Content />
    </Guarded>
  )
  return hasPages ? content : <PanelPage name={label}>{content}</PanelPage>
}
