import shortcuts from '../../config/shortcuts.json'
import { isMac } from '../bridge/system'

export interface Shortcut {
  keys: string[]
  action: string
  group: string
}

export type Pressed = Pick<
  KeyboardEvent,
  'code' | 'key' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'
>

const MODIFIERS = ['Shift', 'Control', 'Alt', 'Meta', 'Unidentified']

/** What the engine calls keys that have no letter of their own. */
const ENGINE_NAMES: Record<string, string> = {
  ArrowLeft: 'LEFT',
  ArrowRight: 'RIGHT',
  ArrowUp: 'UP',
  ArrowDown: 'DOWN',
  ' ': 'SPACE',
  '#': 'SHARP',
  Enter: 'ENTER',
  Escape: 'ESC',
  Backspace: 'BS',
  Tab: 'TAB',
  PageUp: 'PGUP',
  PageDown: 'PGDWN',
  Home: 'HOME',
  End: 'END',
  Insert: 'INS',
  Delete: 'DEL',
}

const SHOWN_NAMES: Record<string, string> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Escape: 'Esc',
}

/** As the keys of a Mac are labelled. What is Control elsewhere is Command there. */
const MAC_NAMES: Record<string, string> = { Ctrl: '⌘', Alt: '⌥', Shift: '⇧' }

/** By the place of the key, so that a Thai keyboard has the same shortcuts as an English one. */
export function shortcutName({ code, ctrlKey, altKey, shiftKey, metaKey }: Pressed): string {
  const hasControl = ctrlKey || (isMac() && metaKey)
  const modifiers = [hasControl && 'Ctrl', altKey && 'Alt', shiftKey && 'Shift']
  return [...modifiers.filter(Boolean), code].join('+')
}

export function findShortcut(pressed: Pressed): Shortcut | undefined {
  const name = shortcutName(pressed)
  return shortcuts.find((shortcut) => shortcut.keys.includes(name))
}

/** 0 to 9 without a modifier, for jumping to a tenth of the film. */
export function digitOf({ code, shiftKey, ctrlKey, altKey, metaKey }: Pressed): number | null {
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(code)?.[1]
  const isPlain = !shiftKey && !ctrlKey && !altKey && !metaKey
  return digit !== undefined && isPlain ? Number(digit) : null
}

/** The sign on an English keyboard where that is known: a Thai one gives Thai letters. */
function signOf({ code, key: sign, shiftKey }: Pressed): string {
  const letter = /^Key([A-Z])$/.exec(code)?.[1]
  const digit = /^Digit(\d)$/.exec(code)?.[1]
  if (letter) return shiftKey ? letter : letter.toLowerCase()
  if (digit && !shiftKey) return digit
  return ENGINE_NAMES[sign] ?? sign
}

/** The key as mpv's input.conf writes it: `Ctrl+1`, `Shift+UP`, `F9`, `z`. */
export function engineKey(pressed: Pressed): string | null {
  const { key: given, ctrlKey, altKey, shiftKey, metaKey } = pressed
  if (MODIFIERS.includes(given)) return null
  const sign = signOf(pressed)
  // The shift of a letter or a sign is in the sign already.
  const showsShift = shiftKey && sign.length > 1
  const modifiers = [ctrlKey && 'Ctrl', altKey && 'Alt', showsShift && 'Shift', metaKey && 'Meta']
  return [...modifiers.filter(Boolean), sign].join('+')
}

export function shownKeys(keys: string): string[] {
  const names = isMac() ? { ...SHOWN_NAMES, ...MAC_NAMES } : SHOWN_NAMES
  return keys.split('+').map((each) => names[each] ?? each.replace(/^(Key|Digit)/, ''))
}
