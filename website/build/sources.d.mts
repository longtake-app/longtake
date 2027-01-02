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
interface Places {
  installer: string
  help: string
}

export function downloadMenu(words: Words, places: Places, others?: Source[]): string
