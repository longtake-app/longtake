import type { Extension } from './extensionTypes'

/** A page of an extension that is loaded now, and the way to speak to it. */
interface LivingPage {
  identifier: string
  send: (message: object) => void
  hasFilm: boolean
}

const pages = new Set<LivingPage>()
const waiting = new Map<number, (answer: unknown) => void>()
let nextQuestion = 1
const PATIENCE_MILLISECONDS = 15_000

export function enterPage(page: LivingPage): () => void {
  pages.add(page)
  return () => void pages.delete(page)
}

/** The page over the film hears first: it is there for as long as the film plays. */
function pageOf(identifier: string): LivingPage | undefined {
  const own = [...pages].filter((page) => page.identifier === identifier)
  return own.find((page) => page.hasFilm) ?? own[0]
}

export function runCommand(extension: Extension, command: string): boolean {
  const page = pageOf(extension.identifier)
  page?.send({ longtake: 'command', command })
  return page !== undefined
}

/** Asks an extension something and waits for what it gives back. */
export function askPage(extension: Extension, about: string, values: object): Promise<unknown> {
  const page = pageOf(extension.identifier)
  if (!page) return Promise.reject(new Error('the extension is not running'))
  const question = nextQuestion++
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      waiting.delete(question)
      reject(new Error('the extension does not answer'))
    }, PATIENCE_MILLISECONDS)
    waiting.set(question, (answer) => {
      clearTimeout(timer)
      waiting.delete(question)
      resolve(answer)
    })
    page.send({ longtake: 'question', question, about, values })
  })
}

export function hearReply(question: unknown, answer: unknown): void {
  waiting.get(Number(question))?.(answer)
}
