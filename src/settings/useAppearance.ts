import { useEffect } from 'react'

import { currentLanguage } from '../language/words'
import { coloursOf, themeOf } from './appearance'
import { settingsStore } from './settingsStore'

/** Puts the chosen colours, language and amount of motion on the page as a whole. */
export function useAppearance(): void {
  const theme = settingsStore.use((settings) => settings.theme)
  const accent = settingsStore.use((settings) => settings.accent)
  const language = settingsStore.use((settings) => settings.language)
  const motion = settingsStore.use((settings) => settings.motion)

  useEffect(() => {
    const { style } = document.documentElement
    for (const [name, colour] of Object.entries(coloursOf(theme, accent))) {
      style.setProperty(`--${name}`, colour)
    }
    style.colorScheme = themeOf(theme).isLight ? 'light' : 'dark'
  }, [theme, accent])

  useEffect(() => {
    document.documentElement.lang = currentLanguage(language)
  }, [language])

  useEffect(() => {
    const wish = window.matchMedia('(prefers-reduced-motion: reduce)')
    const settle = () => {
      const isReduced = motion === 'reduced' || (motion === 'automatic' && wish.matches)
      document.documentElement.dataset.motion = isReduced ? 'reduced' : 'full'
    }
    settle()
    wish.addEventListener('change', settle)
    return () => wish.removeEventListener('change', settle)
  }, [motion])
}
