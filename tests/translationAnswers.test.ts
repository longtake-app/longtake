import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import languages from '../config/languages.json'
import { problemOf } from '../website/server/checkAnswer.mjs'
import { makePass, voterOf } from '../website/server/pass.mjs'

const VOTER = '0b8f2c1e-6a5d-4f0e-9d3b-7c2a1e4f5a60'
const answer = (changes: object) => ({
  language: 'fr',
  name: 'welcome.left',
  text: 'Il reste {time}',
  ...changes,
})

describe('an answer about a translation', () => {
  it('may say of every text we have that it reads well', () => {
    for (const language of Object.keys(languages).filter((code) => code !== 'en')) {
      const book: Record<string, string> = JSON.parse(
        readFileSync(`languages/${language}.json`, 'utf8'),
      )
      for (const [name, text] of Object.entries(book)) {
        const problem = problemOf({ language, name, text })
        expect(problem, `${language} ${name}: ${text}`).toBeNull()
      }
    }
  })

  it.each([
    ['another language', { language: 'xx' }, 'language'],
    ['English itself', { language: 'en' }, 'language'],
    ['what every object has', { name: 'constructor' }, 'name'],
    ['nothing', { text: ' ' }, 'text'],
    ['a text that never ends', { text: `{time}${'a'.repeat(500)}` }, 'text'],
    ['letters that turn the line around', { text: '{time} \u202eabc' }, 'text'],
    ['a lost placeholder', { text: 'Il reste' }, 'placeholders'],
    ['more lines', { text: 'Il reste\n{time}' }, 'lines'],
    ['an address', { text: '{time} www.example.test' }, 'address'],
    ['an address as a name', { credit: 'https://example.test' }, 'credit'],
    ['a long name', { credit: 'a'.repeat(41) }, 'credit'],
  ])('does not take %s', (_what, changes, problem) => {
    expect(problemOf(answer(changes))).toBe(problem)
  })

  it('takes a name for the credits, or none', () => {
    expect(problemOf(answer({ credit: 'Zoë' }))).toBeNull()
    expect(problemOf(answer({ credit: null }))).toBeNull()
  })
})

describe('the pass of a person', () => {
  it('belongs to one voter for a while', async () => {
    expect(await voterOf(await makePass(VOTER, 5, 'secret'), 'secret')).toBe(VOTER)
    expect(await voterOf(await makePass(VOTER, -1, 'secret'), 'secret')).toBeNull()
  })

  it('cannot be made or changed by anybody else', async () => {
    const pass = await makePass(VOTER, 5, 'secret')
    expect(await voterOf(pass, 'another')).toBeNull()
    expect(await voterOf(pass.replace('0b8f2c1e', '1b8f2c1e'), 'secret')).toBeNull()
    expect(await voterOf('nonsense', 'secret')).toBeNull()
    expect(await voterOf(null, 'secret')).toBeNull()
  })
})
