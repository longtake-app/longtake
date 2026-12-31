import { Check } from 'lucide-react'

import interfaceConfiguration from '../../config/interface.json'
import styles from './SettingsPanel.module.css'
import { changeSettings, settingsStore } from './settingsStore'

export function AccentChoice() {
  const accent = settingsStore.use((settings) => settings.accent)
  return (
    <div className={styles.accents} role="radiogroup">
      {Object.entries(interfaceConfiguration.accents).map(([name, colour]) => (
        <button
          key={name}
          type="button"
          role="radio"
          aria-label={name}
          aria-checked={name === accent}
          style={{ background: colour }}
          onClick={() => void changeSettings({ accent: name })}
        >
          {name === accent && <Check size={16} strokeWidth={3} />}
        </button>
      ))}
    </div>
  )
}
