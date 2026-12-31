import { describe, expect, it } from 'vitest'

import shortcuts from '../config/shortcuts.json'
import english from '../src/language/english.json'
import thai from '../src/language/thai.json'
import { chooseWords, sayIn } from '../src/language/words'
import { plainTitle } from '../src/text/fileNames'
import { formatTime } from '../src/text/formatTime'

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).toSorted()

describe('words', () => {
  it('are there in both languages, with the same places to fill', () => {
    expect(Object.keys(thai)).toEqual(Object.keys(english))
    for (const [name, text] of Object.entries(english)) {
      const other = thai[name as keyof typeof thai]
      expect(placeholders(other), name).toEqual(placeholders(text))
    }
  })

  it('name every action and group of keys', () => {
    for (const { action, group } of shortcuts) {
      expect(english).toHaveProperty([`action.${action}`])
      expect(english).toHaveProperty([`shortcuts.${group}`])
    }
  })

  it('are filled in', () => {
    expect(sayIn('en')('control.skipBack', { seconds: 10 })).toBe('Back 10 seconds')
  })

  it('of an extension fall back to a language it has', () => {
    expect(chooseWords({ en: 'Clock' }, 'th')).toBe('Clock')
    expect(chooseWords({ ja: '時計' }, 'th')).toBe('時計')
  })
})

describe('times', () => {
  it('show hours only when there are some', () => {
    expect([0, 65, 3725, Number.NaN].map(formatTime)).toEqual(['0:00', '1:05', '1:02:05', '0:00'])
  })
})

describe('titles', () => {
  it('are shown without what a release writes around them', () => {
    expect(plainTitle('[Group] Show - 01 (BD 1080p HEVC) [ABCD1234].mkv')).toBe('Show - 01')
    expect(plainTitle('Two Days of Rain (2019).mkv')).toBe('Two Days of Rain (2019)')
    expect(plainTitle('Some_Show_-_02.mp4')).toBe('Some Show - 02')
    // Nothing would be left of it.
    expect(plainTitle('[2024-01-01].mkv')).toBe('[2024-01-01]')
  })
})
