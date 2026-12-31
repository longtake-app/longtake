import interfaceConfiguration from '../../config/interface.json'
import themes from '../../config/themes.json'

export interface Theme {
  name: string
  isLight: boolean
  colours: Record<string, string>
}

export const allThemes = themes as Record<string, Theme>
const FALLBACK = 'longtake'
/** The accent that the theme brings itself. */
export const OWN_ACCENT = 'theme'

type Shades = { dark: string; light: string }
export const allAccents = interfaceConfiguration.accents as Record<string, Shades>

export function themeOf(name: string): Theme {
  return allThemes[name] ?? allThemes[FALLBACK]!
}

/** Every colour of the page under its name in tokens.css, with the person's accent put in. */
export function coloursOf(themeName: string, accentName: string): Record<string, string> {
  const { colours, isLight } = themeOf(themeName)
  const accent = allAccents[accentName]
  if (!accent) return colours
  const shade = isLight ? 'light' : 'dark'
  const ink = interfaceConfiguration.accentInks[shade]
  return { ...colours, accent: accent[shade], 'accent-ink': ink }
}
