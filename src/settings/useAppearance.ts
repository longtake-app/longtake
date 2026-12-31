import { useEffect } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { currentLanguage } from '../language/words'
import { settingsStore } from './settingsStore'

const accents: Record<string, string> = interfaceConfiguration.accents

/** Puts the chosen colour, language and amount of motion on the page as a whole. */
export function useAppearance(): void {
  const accent = settingsStore.use((settings) => settings.accent)
  const language = settingsStore.use((settings) => settings.language)
  const motion = settingsStore.use((settings) => settings.motion)

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--accent', accents[accent] ?? interfaceConfiguration.accents.amber)
    root.lang = currentLanguage(language)
  }, [accent, language])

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
