import { Ellipsis, type LucideIcon } from 'lucide-react'
import { createElement, useRef, useState } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { describe } from '../components/describe'
import { extensionIcon } from '../extensions/extensionIcons'
import { extensionStore } from '../extensions/extensionStore'
import { chooseWords, useWords } from '../language/words'
import { Fold, FoldingRows } from '../movement/Fold'
import { openPanel, panelOf, type OpenPanel } from '../window/viewStore'
import styles from './PanelTabs.module.css'
import { useTabRows } from './useTabRows'

interface Tab {
  name: OpenPanel
  icon: LucideIcon
  label: string
  /** What stands below the sign, where the whole name is too long for it. */
  short?: string
}

interface PanelTabsProperties {
  panel: OpenPanel
  /** Those of the program. All of them are always there. */
  own: Tab[]
}

/** The same as between the tabs in PanelTabs.module.css. */
const TAB_GAP = 0

/**
 * As many as there is room for, whatever is installed. The panel that is open always has its place
 * among them.
 */
function placeTabs(added: Tab[], panel: OpenPanel, room: number): [Tab[], Tab[]] {
  if (added.length <= room) return [added, []]
  // One place goes to the button for the rest.
  const first = added.slice(0, room - 1)
  const open = added.find(({ name }) => name === panel)
  const shown = open && !first.includes(open) ? [...first.slice(0, -1), open] : first
  return [shown, added.filter((tab) => !shown.includes(tab))]
}

export function PanelTabs({ panel, own }: PanelTabsProperties) {
  const { say, language } = useWords()
  const [isOpen, setIsOpen] = useState(false)
  const extensions = extensionStore.use((store) => store.extensions)
  const added = extensions
    .filter((each) => each.kind === 'panel' && each.isEnabled)
    .map((each): Tab => ({
      name: panelOf(each.identifier),
      icon: extensionIcon(each.icon),
      label: chooseWords(each.name, language),
    }))
  const [shown, rest] = placeTabs(added, panel, interfaceConfiguration.panelTabs - own.length)

  const row = useRef<HTMLDivElement>(null)
  const names = [...own, ...shown].map(({ label, short = label }) => short)
  const rows = useTabRows(row, names.join('\n'))

  function choose(name: OpenPanel) {
    setIsOpen(false)
    openPanel(name)
  }

  return (
    <nav className={styles.place}>
      <div ref={row} className={styles.tabs} data-rows={rows}>
        <FoldingRows
          rows={[...own, ...(added.length > 0 ? ['divider' as const] : []), ...shown]}
          keyOf={(tab) => (tab === 'divider' ? tab : tab.name)}
          way="across"
          gap={TAB_GAP}
        >
          {(tab) =>
            tab === 'divider' ? (
              <span className={styles.divider} />
            ) : (
              <TabButton tab={tab} isOn={panel === tab.name} onPress={() => choose(tab.name)} />
            )
          }
        </FoldingRows>
        <Fold way="across" gap={TAB_GAP}>
          {rest.length > 0 && (
            <TabButton
              tab={{ icon: Ellipsis, label: say('panel.more') }}
              isOn={isOpen}
              onPress={() => setIsOpen(!isOpen)}
            />
          )}
        </Fold>
      </div>
      <Fold>
        {isOpen && rest.length > 0 && (
          <div className={styles.rest}>
            {rest.map(({ name, icon, label }) => (
              <button key={name} type="button" onClick={() => choose(name)}>
                {createElement(icon, { size: 17, strokeWidth: 2 })}
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}
      </Fold>
    </nav>
  )
}

interface TabButtonProperties {
  tab: Omit<Tab, 'name'>
  isOn: boolean
  onPress: () => void
}

/** A sign with its name below it, so that nobody has to guess or to point at it first. */
function TabButton({ tab: { icon, label, short = label }, isOn, onPress }: TabButtonProperties) {
  return (
    <button
      type="button"
      className={styles.tab}
      aria-label={label}
      aria-pressed={isOn}
      onClick={onPress}
      {...describe({ text: label, side: 'below' })}
    >
      {createElement(icon, { size: 17, strokeWidth: 2 })}
      <span>{short}</span>
    </button>
  )
}
