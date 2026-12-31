import configuration from '../../config/setup.json'
import allLanguages from '../../config/languages.json'
import english from '../../languages/setup/en.json'
import { setupStore } from './setupStore'

export type SetupWord = keyof typeof english
type Book = Partial<Record<SetupWord, string>>

const FALLBACK = 'en'
const books = import.meta.glob<Book>('../../languages/setup/*.json', {
  import: 'default',
  eager: true,
})

const known: Record<string, { name: string }> = allLanguages
export const setupLanguages = configuration.languages.map((code) => ({
  code,
  name: known[code]?.name ?? code,
}))

/** English, unless the program was told before to use another one that there is a book for. */
export function firstLanguage(chosenBefore: string): string {
  return configuration.languages.includes(chosenBefore) ? chosenBefore : FALLBACK
}

export function sayIn(language: string, values: Record<string, string | number>) {
  const book = books[`../../languages/setup/${language}.json`]
  return (name: SetupWord) => {
    const words = book?.[name] ?? english[name]
    return words.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole))
  }
}

export type SaySetup = ReturnType<typeof sayIn>

export function useSetupWords(): SaySetup {
  const language = setupStore.use((state) => state.language)
  const facts = setupStore.use((state) => state.facts)
  return sayIn(language, {
    version: facts?.version ?? '',
    installed: facts?.installedVersion ?? '',
    size: configuration.shownMegabytes,
  })
}

/** Some pages have no note or no second button. */
export function isWord(name: string): name is SetupWord {
  return name in english
}
