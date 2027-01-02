import english from '../../languages/en.json'
import known from '../../config/languages.json'
import { isMac } from '../bridge/system'
import { settingsStore } from '../settings/settingsStore'
import { createStore } from '../state/createStore'

export type WordName = keyof typeof english
export type WordValues = Record<string, string | number>
export type Say = (name: WordName, values?: WordValues) => string
type Book = Partial<Record<WordName, string>>

interface Language {
  name: string
  isRightToLeft?: boolean
}

export const allLanguages = known as Record<string, Language>
const FALLBACK = 'en'

export const wordNames = Object.keys(english) as WordName[]

/** Each is a file of its own that is read only when somebody wants it. */
const files = import.meta.glob<Book>(['../../languages/*.json', '!../../languages/en.json'], {
  import: 'default',
})
const bookStore = createStore<Record<string, Book>>({ [FALLBACK]: english })

/** "pt" for somebody in Lisbon and "zh-TW" both lead to a book that is there. */
export function findLanguage(wanted: string): string | null {
  if (allLanguages[wanted]) return wanted
  try {
    const { language, script, region } = new Intl.Locale(wanted).maximize()
    const names = [`${language}-${script}`, `${language}-${region}`, language]
    const sister = Object.keys(allLanguages).find((name) => name.split('-')[0] === language)
    return names.find((name) => allLanguages[name]) ?? sister ?? null
  } catch {
    return null
  }
}

/** The person's choice, else the first language of the system that there is a book for. */
export function currentLanguage(chosen: string = settingsStore.read().language): string {
  if (allLanguages[chosen]) return chosen
  for (const wanted of navigator.languages) {
    const found = findLanguage(wanted)
    if (found) return found
  }
  return FALLBACK
}

export async function loadLanguage(language: string = currentLanguage()): Promise<void> {
  const load = files[`../../languages/${language}.json`]
  if (bookStore.read()[language] || !load) return
  bookStore.change({ [language]: await load() })
}

/** For the demonstration, where a text can be pointed at and another tried in its place. */
let dress = (_name: WordName, text: string): string => text
export function dressWords(wanted: typeof dress): void {
  dress = wanted
}
export function tryWord(language: string, name: WordName, text: string): void {
  bookStore.change({ [language]: { ...bookStore.read()[language], [name]: text } })
}

/** A text that names something of Windows has a sister for a Mac, as `cast.firewallOnMac`. */
function nameHere(name: WordName): WordName {
  const sister = `${name}OnMac`
  return isMac() && sister in english ? (sister as WordName) : name
}

/** What a book does not have yet is said in English. */
export function sayIn(language: string): Say {
  const book = bookStore.read()[language]
  return (wanted, values = {}) => {
    const name = nameHere(wanted)
    const words = book?.[name] || english[name]
    const filled = words.replace(/\{(\w+)\}/g, (whole, key) => String(values[key] ?? whole))
    return dress(name, filled)
  }
}

/** Outside of components, such as for what a key press tells. */
export const say: Say = (name, values) => sayIn(currentLanguage())(name, values)

export function useWords(): { say: Say; language: string } {
  const chosen = settingsStore.use((settings) => settings.language)
  const language = currentLanguage(chosen)
  bookStore.use((books) => books[language])
  return { say: sayIn(language), language }
}

/** Words an extension brings, which need not exist in every language. */
export function chooseWords(words: Record<string, string>, language: string): string {
  const short = language.split('-')[0] ?? language
  return words[language] ?? words[short] ?? words[FALLBACK] ?? Object.values(words)[0] ?? ''
}
