import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { downloadMenu, otherSources, sourceCards } from '../website/build/sources.mjs'
import site from '../website/site.json'
import thai from '../website/words/th.json'
import english from '../website/words/en.json'

const INSTALLER = 'https://installer.test'
const store = { id: 'store', name: 'Microsoft Store', icon: 'store', address: 'https://store.test' }
const winget = { id: 'winget', name: 'winget', icon: 'terminal', command: 'winget install Example' }
const both = (isStoreOpen: boolean, isWingetOpen: boolean) => [
  { ...store, isOpen: isStoreOpen },
  { ...winget, isOpen: isWingetOpen },
]

describe('the places that hand the program out', () => {
  it('leads nowhere and gives no command before a place is open', () => {
    const cards = sourceCards('en', english, both(false, false))
    expect(cards).not.toContain(store.address)
    expect(cards).not.toContain(winget.command)
    expect(cards.split(english['sources.soon'])).toHaveLength(3)
  })

  it('leads there once it is open', () => {
    const cards = sourceCards('en', english, both(true, true))
    expect(cards).toContain(`href="${store.address}"`)
    expect(cards).toContain(winget.command)
    expect(cards).not.toContain(english['sources.soon'])
  })

  it('lets somebody choose where to download from, once there is a choice', () => {
    const before = downloadMenu(english, INSTALLER, both(false, false))
    expect(before.match(/<a /g)).toHaveLength(1)
    expect(before).not.toContain('data-copy')
    const after = downloadMenu(english, INSTALLER, both(true, true))
    expect(after).toContain(`href="${store.address}"`)
    expect(after).toContain(`data-copy="${winget.command}"`)
  })

  it('counts every place under a name that the server takes', () => {
    const pages = ['index', 'install', 'support'].map((page) =>
      readFileSync(`website/pages/${page}.html`, 'utf8'),
    )
    const menu = downloadMenu(english, INSTALLER, both(true, true))
    const named = [...[menu, ...pages].join('').matchAll(/data-counted="([^"]+)"/g)]
    expect(named.length).toBeGreaterThan(3)
    for (const [, name] of named) expect(site.counted).toContain(name)
  })

  it('says on the home page what is open and what is to come', () => {
    expect(otherSources(english, both(true, false))).toBe(
      'Also available from Microsoft Store. Coming soon to winget.',
    )
    expect(otherSources(thai, both(false, false))).toContain('Microsoft Store และ winget')
  })
})
