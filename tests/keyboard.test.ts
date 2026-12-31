import { describe, expect, it } from 'vitest'

import shortcuts from '../config/shortcuts.json'
import { keyboardActions } from '../src/keyboard/keyboardActions'
import { digitOf, engineKey, findShortcut, type Pressed } from '../src/keyboard/keyNames'
import { readBindings } from '../src/keyboard/personalKeys'

function pressed(code: string, sign: string, held: Partial<Pressed> = {}): Pressed {
  const nothingHeld = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }
  return { code, key: sign, ...nothingHeld, ...held }
}

describe('shortcuts', () => {
  it('each does something, and no key does two things', () => {
    for (const { action } of shortcuts) expect(keyboardActions).toHaveProperty(action)
    const keys = shortcuts.flatMap((shortcut) => shortcut.keys)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('work with a Thai keyboard too', () => {
    expect(findShortcut(pressed('KeyF', 'ด'))?.action).toBe('toggleFullscreen')
    expect(engineKey(pressed('KeyI', 'ร'))).toBe('i')
  })

  it('jump by digits only when nothing else is held', () => {
    expect(digitOf(pressed('Digit4', '4'))).toBe(4)
    expect(digitOf(pressed('Digit4', '4', { ctrlKey: true }))).toBeNull()
  })
})

describe('keys for mpv', () => {
  it('are named as input.conf names them', () => {
    expect(engineKey(pressed('Digit1', '1', { ctrlKey: true }))).toBe('Ctrl+1')
    expect(engineKey(pressed('ArrowUp', 'ArrowUp', { shiftKey: true }))).toBe('Shift+UP')
    expect(engineKey(pressed('KeyA', 'A', { shiftKey: true }))).toBe('A')
    expect(engineKey(pressed('F9', 'F9'))).toBe('F9')
    expect(engineKey(pressed('ShiftLeft', 'Shift', { shiftKey: true }))).toBeNull()
  })

  it('count as personal only when mpv did not bring them itself', () => {
    const personal = readBindings([
      { key: 'Ctrl+1', cmd: 'show-text sharp' },
      { key: 'SPACE', cmd: 'cycle pause', is_weak: true },
      { key: 'MBTN_LEFT', cmd: 'cycle pause' },
      { key: 'x', cmd: 'ignore' },
    ])
    expect([...personal]).toEqual(['CTRL+1'])
  })
})
