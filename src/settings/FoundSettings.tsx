import { ChevronRight } from 'lucide-react'
import { useContext } from 'react'

import { engineStore } from '../engine/engineStore'
import { useWords, type WordName } from '../language/words'
import { FoldingRows } from '../movement/Fold'
import { PanelMemory } from '../panels/panelMemory'
import { openPanel, type PanelName } from '../window/viewStore'
import styles from './FoundSettings.module.css'
import { pointTo } from './pointTo'
import { findPlaces, type SettingsPlace } from './settingsPlaces'

const FILM_PANELS: PanelName[] = ['tracks', 'picture']

interface FoundSettingsProperties {
  text: string
  /** Called with the page of the settings that it leads to, when it is one of them. */
  onLeave: (view: string | null) => void
}

/** Settings of the whole program, wherever they lie. A press leads there and shows the place. */
export function FoundSettings({ text, onLeave }: FoundSettingsProperties) {
  const { say, language } = useWords()
  const memory = useContext(PanelMemory)
  const hasFilm = engineStore.use((engine) => engine.isRunning)
  const found = findPlaces(text, say, language)

  function go({ label, panel, view }: SettingsPlace) {
    if (panel !== 'settings' && view) memory?.set(panel, view)
    onLeave(panel === 'settings' ? (view ?? null) : null)
    openPanel(panel)
    void pointTo(say(label))
  }

  const placeOf = ({ panel, view }: SettingsPlace) =>
    panel === 'settings'
      ? `${say('control.settings')} · ${say(`settings.view.${view}` as WordName)}`
      : say(`control.${panel}` as WordName)

  return (
    <div className={styles.found}>
      {found.length === 0 && <p>{say('settings.noMatch')}</p>}
      <FoldingRows rows={found} keyOf={({ label }) => label}>
        {(place) => {
          const waits = !hasFilm && FILM_PANELS.includes(place.panel)
          return (
            <button type="button" disabled={waits} onClick={() => go(place)}>
              <span>
                <strong>{say(place.label)}</strong>
                <small>{waits ? say('settings.needsFilm') : placeOf(place)}</small>
              </span>
              <ChevronRight size={17} />
            </button>
          )
        }}
      </FoldingRows>
    </div>
  )
}
