import type { CSSProperties } from 'react'

import { useWords } from '../language/words'
import { Tick } from '../movement/Tick'
import { allAccents, allThemes, OWN_ACCENT, themeOf } from './appearance'
import { changeSettings, settingsStore } from './settingsStore'
import styles from './ThemeChoice.module.css'

/** Each theme as a small window of its own, so that nobody has to try them one by one. */
export function ThemeChoice() {
  const { say } = useWords()
  const chosen = settingsStore.use((settings) => settings.theme)
  return (
    <div className={styles.themes} role="radiogroup" aria-label={say('settings.theme')}>
      {Object.entries(allThemes).map(([identifier, { name, colours }]) => (
        <button
          key={identifier}
          type="button"
          role="radio"
          aria-checked={identifier === chosen}
          onClick={() => void changeSettings({ theme: identifier })}
        >
          <span className={styles.window} style={asProperties(colours)} aria-hidden="true">
            <span className={styles.side} />
            <span className={styles.line} />
            <span className={styles.line} />
            <span className={styles.dock} />
          </span>
          {name}
        </button>
      ))}
    </div>
  )
}

function asProperties(colours: Record<string, string>): CSSProperties {
  return Object.fromEntries(Object.entries(colours).map(([name, value]) => [`--${name}`, value]))
}

export function AccentChoice() {
  const { say } = useWords()
  const accent = settingsStore.use((settings) => settings.accent)
  const theme = themeOf(settingsStore.use((settings) => settings.theme))
  const shade = theme.isLight ? 'light' : 'dark'
  const choices = [
    [OWN_ACCENT, theme.colours.accent] as const,
    ...Object.entries(allAccents).map(([name, shades]) => [name, shades[shade]] as const),
  ]
  return (
    <div className={styles.accents} role="radiogroup" aria-label={say('settings.accent')}>
      {choices.map(([name, colour]) => (
        <button
          key={name}
          type="button"
          role="radio"
          aria-label={name}
          aria-checked={name === accent}
          style={{ background: colour }}
          onClick={() => void changeSettings({ accent: name })}
        >
          <Tick isShown={name === accent} size={15} weight={3} />
        </button>
      ))}
    </div>
  )
}
