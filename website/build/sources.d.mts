interface Source {
  id: string
  name: string
  icon: string
  address?: string
  command?: string
  badge?: string
  isOpen: boolean
}

type Words = Record<string, string>

export function sourceCards(language: string, words: Words, others?: Source[]): string
export function downloadMenu(words: Words, installerAddress: string, others?: Source[]): string
export function otherSources(words: Words, others?: Source[]): string
