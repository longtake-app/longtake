import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import languages from '../config/languages.json'
import shortcuts from '../config/shortcuts.json'
import english from '../languages/en.json'
import { chooseWords, findLanguage, loadLanguage, sayIn } from '../src/language/words'
import { plainTitle } from '../src/text/fileNames'
import { formatTime } from '../src/text/formatTime'

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).toSorted()

describe('words', () => {
  it.each(Object.keys(languages))('are there in %s, with the same places to fill', (code) => {
    const book = JSON.parse(readFileSync(`languages/${code}.json`, 'utf8')) as typeof english
    expect(Object.keys(book)).toEqual(Object.keys(english))
    for (const [name, text] of Object.entries(english)) {
      const other = book[name as keyof typeof english]
      expect(other.trim(), `${code} ${name}`).not.toBe('')
      expect(placeholders(other), `${code} ${name}`).toEqual(placeholders(text))
      expect(other.split('\n').length, `${code} ${name}`).toBe(text.split('\n').length)
    }
  })

  it('have no book that nobody can choose', () => {
    const books = readdirSync('languages')
      .filter((file) => file.endsWith('.json'))
      .map((file) => file.replace('.json', ''))
    expect(books.toSorted()).toEqual(Object.keys(languages).toSorted())
  })

  it('come in the language of Windows, or the nearest there is', () => {
    const wanted = ['th-TH', 'zh-TW', 'zh-CN', 'pt', 'pt-AO', 'en-GB', 'tlh', 'not a language']
    const found = ['th', 'zh-Hant', 'zh-Hans', 'pt-BR', 'pt-BR', 'en', null, null]
    expect(wanted.map(findLanguage)).toEqual(found)
  })

  it('are read when they are wanted, and in English until then', async () => {
    expect(sayIn('th')('control.play')).toBe('Play')
    await loadLanguage('th')
    expect(sayIn('th')('control.play')).toBe('เล่น')
  })

  it('name every action and group of keys', () => {
    for (const { action, group } of shortcuts) {
      expect(english).toHaveProperty([`action.${action}`])
      expect(english).toHaveProperty([`shortcuts.${group}`])
    }
  })

  it('are filled in', () => {
    expect(sayIn('en')('control.skipBack', { seconds: 10 })).toBe('Rewind 10 seconds')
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
