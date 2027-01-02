import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import {
  problemsOfBranch,
  problemsOfMessage,
  problemsOfTitle,
} from '../development/contribution.mjs'
import rules from '../development/contributionRules.json'

describe('the title of a commit', () => {
  it('says its kind and what is so now', () => {
    for (const title of [
      'Feature: The taskbar icon shows how far the film is',
      'Fix: No player is left behind after a crash',
      'Version 0.2.17: progress on the icon in the taskbar',
      'Version 0.3.0-beta.1: a trial',
      'Merge main, and what was new there',
    ])
      expect(problemsOfTitle(title), title).toEqual([])
  })

  it('is refused without a kind, with a stop at its end, too long or too small', () => {
    expect(problemsOfTitle('Show progress')).toHaveLength(1)
    expect(problemsOfTitle('feat: Show progress')).toHaveLength(1)
    expect(problemsOfTitle('Fix: The bar is right.')).toHaveLength(1)
    expect(problemsOfTitle('Fix: the bar is right')).toHaveLength(1)
    expect(problemsOfTitle(`Fix: The ${'very '.repeat(20)}long bar`)).toHaveLength(1)
  })

  it('stands alone on its line', () => {
    expect(problemsOfMessage('Fix: The bar is right\n\nIt was left.')).toEqual([])
    expect(problemsOfMessage('Fix: The bar is right\nIt was left.')).toHaveLength(1)
  })
})

describe('the name of a branch', () => {
  it('is a kind and a few words', () => {
    for (const name of ['main', 'mac', 'feature/taskbar-progress', 'fix/hover-in-menu-2'])
      expect(problemsOfBranch(name), name).toEqual([])
    for (const name of ['patch-1', 'feature/Taskbar', 'feature/two words', 'feat/bar', 'fix/'])
      expect(problemsOfBranch(name), name).toHaveLength(1)
  })
})

it('every kind is explained to those who take part', () => {
  const guide = readFileSync('CONTRIBUTING.md', 'utf8')
  for (const kind of Object.keys(rules.kinds)) expect(guide).toContain(`\`${kind}/`)
})
