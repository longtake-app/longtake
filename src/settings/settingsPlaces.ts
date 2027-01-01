import configuration from '../../config/settings-places.json'
import type { Say, WordName } from '../language/words'
import type { PanelName } from '../window/viewStore'

export interface SettingsPlace {
  label: WordName
  panel: PanelName
  /** The page of that panel, where it has several. */
  view?: string
  also?: string
}

const places = configuration.places as SettingsPlace[]
const also = configuration.also as Record<string, Record<string, string>>
const plain = (text: string) => text.toLocaleLowerCase().normalize('NFKC')

/** What else people call it, in their language and in English. */
function otherWords({ also: name }: SettingsPlace, language: string): string {
  const words = name ? also[name] : undefined
  return [words?.[language], words?.en].join(' ')
}

/** Every word has to be found. What is called so stands before what is only known as it. */
export function findPlaces(text: string, say: Say, language: string): SettingsPlace[] {
  const wanted = plain(text).split(/\s+/).filter(Boolean)
  if (wanted.length === 0) return []
  const holds = (whole: string) => wanted.every((word) => plain(whole).includes(word))
  const named = places.filter(({ label }) => holds(say(label)))
  const known = places.filter(
    (place) =>
      !named.includes(place) && holds(`${say(place.label)} ${otherWords(place, language)}`),
  )
  return [...named, ...known]
}
