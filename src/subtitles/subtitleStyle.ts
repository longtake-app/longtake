import configuration from '../../config/subtitle-style.json'

/** How subtitles look that bring no style of their own. Sizes count in 720ths of the height. */
export interface SubtitleStyle {
  font: string
  /** The size of mpv.conf, before `scale`. */
  size: number
  /** For every kind of subtitles, also those with a size of their own and pictures. */
  scale: number
  isBold: boolean
  colour: string
  outlineSize: number
  outlineColour: string
  shadow: number
  /** How dark the box behind the words is. At 0 there is none. */
  backOpacity: number
  /** Whether lines that bring a style of their own take this one too. */
  overridesOwn: boolean
}

type Value = string | number | boolean
export type EngineValues = Record<string, Value>

const { properties, boxMargin } = configuration
const FORCED = 'force'
const NOT_FORCED = 'scale'
const BOX = 'background-box'
const PLAIN = 'outline-and-shadow'
const SHADOW_OPACITY = 0.56
const BLACK = '#000000'

/** mpv writes the opacity first: #AARRGGBB. */
export function engineColour(colour: string, opacity = 1): string {
  const share = Math.round(opacity * 255)
  return `#${share.toString(16).padStart(2, '0')}${colour.slice(1)}`.toUpperCase()
}

/** "#C0808080" as the colour and how much of it is seen. */
export function readColour(text: unknown): { colour: string; opacity: number } {
  const digits = /^#?([0-9a-f]{2})?([0-9a-f]{6})$/i.exec(String(text))
  if (!digits) return { colour: BLACK, opacity: 1 }
  const [, share, colour = ''] = digits
  return {
    colour: `#${colour.toLowerCase()}`,
    opacity: share ? Number.parseInt(share, 16) / 255 : 1,
  }
}

const numberIn = (values: EngineValues, name: string) => Number(values[name] ?? 0)

/** The style that mpv has now, whether it comes from mpv.conf or from mpv itself. */
export function readStyle(values: EngineValues): SubtitleStyle {
  const isBox = values[properties.border] === BOX
  const back = readColour(values[properties.backColour])
  return {
    font: String(values[properties.font] ?? 'sans-serif'),
    size: numberIn(values, properties.size),
    scale: Number(values[properties.scale] ?? 1),
    isBold: values[properties.isBold] === true || values[properties.isBold] === 'yes',
    colour: readColour(values[properties.colour]).colour,
    outlineSize: numberIn(values, properties.outlineSize),
    outlineColour: readColour(values[properties.outlineColour]).colour,
    shadow: isBox ? 0 : numberIn(values, properties.shadow),
    backOpacity: isBox ? Math.round(back.opacity * 100) / 100 : 0,
    overridesOwn: values[properties.override] === FORCED,
  }
}

/** The same for mpv. The box and the shadow share one colour and one size there. */
export function engineValues(style: SubtitleStyle): EngineValues {
  const isBox = style.backOpacity > 0
  return {
    [properties.font]: style.font,
    [properties.size]: style.size,
    [properties.scale]: style.scale,
    [properties.isBold]: style.isBold,
    [properties.colour]: engineColour(style.colour),
    [properties.outlineSize]: style.outlineSize,
    [properties.outlineColour]: engineColour(style.outlineColour),
    [properties.border]: isBox ? BOX : PLAIN,
    [properties.shadow]: isBox ? boxMargin : style.shadow,
    [properties.backColour]: engineColour(BLACK, isBox ? style.backOpacity : SHADOW_OPACITY),
    [properties.override]: style.overridesOwn ? FORCED : NOT_FORCED,
  }
}

/**
 * What mpv is to have for the chosen changes. Whatever they do not touch stays as it was found, to
 * the letter: a shade of mpv.conf that this page would round is not rounded.
 */
export function valuesFor(first: EngineValues, chosen: Partial<SubtitleStyle>): EngineValues {
  const found = readStyle(first)
  const untouched = engineValues(found)
  const wanted = engineValues({ ...found, ...chosen })
  return Object.fromEntries(
    Object.entries(wanted).map(([name, value]) => [
      name,
      untouched[name] === value ? (first[name] ?? value) : value,
    ]),
  )
}

export function changedValues(before: EngineValues, after: EngineValues): EngineValues {
  return Object.fromEntries(Object.entries(after).filter(([name, value]) => before[name] !== value))
}
