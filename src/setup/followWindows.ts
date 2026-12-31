import { coloursOf, OWN_ACCENT, themeOf } from '../settings/appearance'

const [DARK, LIGHT] = ['longtake', 'daylight']

/** The installer is as light or dark as Windows, and moves as little as Windows wishes. */
export function followWindows(): void {
  const isLight = window.matchMedia('(prefers-color-scheme: light)')
  const isStill = window.matchMedia('(prefers-reduced-motion: reduce)')
  const settle = () => {
    const root = document.documentElement
    const theme = isLight.matches ? LIGHT : DARK
    for (const [name, colour] of Object.entries(coloursOf(theme, OWN_ACCENT))) {
      root.style.setProperty(`--${name}`, colour)
    }
    root.style.colorScheme = themeOf(theme).isLight ? 'light' : 'dark'
    root.dataset.motion = isStill.matches ? 'reduced' : 'full'
  }
  settle()
  isLight.addEventListener('change', settle)
  isStill.addEventListener('change', settle)
}
