import { afterEach, describe, expect, it } from 'vitest'

import application from '../config/application.json'
import bundle from '../src-tauri/tauri.macos.conf.json'
import { learnSystem } from '../src/bridge/system'
import { findShortcut, shortcutName, shownKeys, type Pressed } from '../src/keyboard/keyNames'
import { sayIn } from '../src/language/words'

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
const withCommand = (code: string): Pressed => ({
  code,
  key: code,
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: true,
})

describe('on a Mac', () => {
  afterEach(() => learnSystem(WINDOWS))

  it('takes Command for what is Control on Windows', () => {
    learnSystem(MAC)
    expect(findShortcut(withCommand('KeyO'))?.action).toBe('openFiles')
    expect(shownKeys('Ctrl+KeyO')).toEqual(['⌘', 'O'])
    // Command and M puts the window away, and must not mute the film as M alone does.
    expect(findShortcut(withCommand('KeyM'))).toBeUndefined()
  })

  it('leaves the keys of Windows as they were', () => {
    learnSystem(WINDOWS)
    expect(shortcutName(withCommand('KeyO'))).toBe('KeyO')
    expect(shownKeys('Ctrl+KeyO')).toEqual(['Ctrl', 'O'])
  })

  it('says nothing of Windows where the two differ', () => {
    expect(sayIn('en')('cast.firewall')).toContain('Windows')
    learnSystem(MAC)
    for (const name of ['cast.firewall', 'default.hint', 'default.choose'] as const) {
      expect(sayIn('en')(name)).not.toContain('Windows')
    }
    expect(sayIn('en')('settings.taskbarProgress')).toContain('Dock')
  })

  it('tells the Finder of every kind of file that it can open', () => {
    const told = bundle.bundle.fileAssociations.flatMap((kind) => kind['ext'])
    expect(told).toEqual([...application.files.video, ...application.files.audio])
  })
})
