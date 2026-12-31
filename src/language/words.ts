import interfaceConfiguration from '../../config/interface.json'
import { settingsStore } from '../settings/settingsStore'
import english from './english.json'
import thai from './thai.json'

export type WordName = keyof typeof english
export type WordValues = Record<string, string | number>
export type Say = (name: WordName, values?: WordValues) => string

const books: Record<string, Record<WordName, string>> = { en: english, th: thai }
const FALLBACK = 'en'

/** The person's choice, else the first language of Windows that there is a book for. */
export function currentLanguage(chosen: string = settingsStore.read().language): string {
  const wanted = [chosen, ...navigator.languages.map((each) => each.split('-')[0] ?? '')]
  return wanted.find((each) => interfaceConfiguration.languages.includes(each)) ?? FALLBACK
}

export function sayIn(language: string): Say {
  const book = books[language] ?? english
  return (name, values = {}) =>
    book[name].replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole))
}

/** Outside of components, such as for what a key press tells. */
export const say: Say = (name, values) => sayIn(currentLanguage())(name, values)

export function useWords(): { say: Say; language: string } {
  const chosen = settingsStore.use((settings) => settings.language)
  const language = currentLanguage(chosen)
  return { say: sayIn(language), language }
}

/** Words an extension brings, which need not exist in every language. */
export function chooseWords(words: Record<string, string>, language: string): string {
  return words[language] ?? words[FALLBACK] ?? Object.values(words)[0] ?? ''
}
