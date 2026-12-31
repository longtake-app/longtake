import { shell } from '../bridge/shell'

export interface Binding {
  key: string
  is_weak?: boolean
  cmd?: string
}

const NOTHING = 'ignore'
const MOUSE = /^(MBTN|WHEEL|MOUSE)/

let personal = new Set<string>()

/** mpv takes the names of keys in any case, but tells `a` from `A`. */
function normal(name: string): string {
  return name
    .split('+')
    .map((part) => (part.length === 1 ? part : part.toUpperCase()))
    .join('+')
}

/** The keys that the person's input.conf or a script of theirs gives a meaning. */
export function readBindings(bindings: Binding[]): Set<string> {
  const own = bindings.filter(({ key: name, cmd: meaning, is_weak: isBuiltIn }) => {
    return !isBuiltIn && meaning !== NOTHING && !MOUSE.test(name)
  })
  return new Set(own.map(({ key: name }) => normal(name)))
}

/** Asked again with every film: a script may bring its keys only then. */
export async function learnPersonalKeys(): Promise<void> {
  const answer = shell().invoke<Binding[]>('engine_command', {
    command: ['get_property', 'input-bindings'],
  })
  personal = readBindings(await answer.catch(() => []))
}

export function isPersonalKey(name: string): boolean {
  return personal.has(normal(name))
}
