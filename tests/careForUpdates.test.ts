import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PretendedEngine } from '../development/pretendedEngine'
import { shell } from '../src/bridge/shell'
import { markStopped } from '../src/engine/engineStore'
import { extensionStore, readExtensions, setUpdatesItself } from '../src/extensions/extensionStore'
import { careForUpdates, wantsNoMore } from '../src/settings/careForUpdates'
import { readProgramFacts } from '../src/settings/programStore'
import { programUpdateStore } from '../src/settings/programUpdate'
import { changeSettings } from '../src/settings/settingsStore'
import { pretend } from './support/pretend'

const DAY = 24 * 60 * 60 * 1000
const GLOW = 'example.film-glow'
const now = DAY * 100

let engine: PretendedEngine
let asked: string[]
const glow = () => extensionStore.read().extensions.find((each) => each.identifier === GLOW)!

beforeEach(async () => {
  markStopped()
  const made = await pretend()
  engine = made.engine
  asked = []
  const { invoke } = made.shell
  vi.spyOn(shell(), 'invoke').mockImplementation((command, values) => {
    asked.push(command)
    return invoke(command, values)
  })
  await changeSettings({
    checksUpdates: false,
    updatesEngineItself: false,
    updatesProgramItself: false,
    updatesCheckedAt: 0,
  })
  await readProgramFacts()
  await readExtensions()
  asked.length = 0
})

describe('updates by themselves', () => {
  it('do not exist until somebody ticks them', async () => {
    await careForUpdates(now)
    expect(asked).toEqual([])
  })

  it('renew only what was ticked, and look once a day', async () => {
    await setUpdatesItself(glow(), true)
    await careForUpdates(now)
    expect(glow()).toMatchObject({ version: 'v2.1', isEnabled: true, updatesItself: true })
    expect(asked).not.toContain('engine_update_look')
    asked.length = 0
    await careForUpdates(now + DAY / 2)
    expect(asked).toEqual([])
    await careForUpdates(now + DAY + 1)
    expect(asked).toContain('extension_updates')
  })

  it('fetch a new version of the program only where that was ticked', async () => {
    await changeSettings({ checksUpdates: true })
    await careForUpdates(now)
    expect(asked).toContain('program_update_look')
    expect(asked).not.toContain('program_update_fetch')
    await changeSettings({ updatesProgramItself: true })
    await careForUpdates(now + DAY + 1)
    expect(asked).toContain('program_update_fetch')
    expect(programUpdateStore.read()).toMatchObject({ isReady: true, problem: null })
    // It is put in when the window is closed, and never in the middle of a film.
    expect(asked).not.toContain('program_update_restart')
  })

  it('only tell of what is new when looking is all that was ticked', async () => {
    await changeSettings({ checksUpdates: true })
    await careForUpdates(now)
    expect(asked).toContain('extension_updates')
    expect(asked).toContain('engine_update_look')
    expect(asked).not.toContain('engine_update_install')
    expect(glow().version).toBe('0.4.0')
  })

  it('leave mpv alone while a film is open', async () => {
    await changeSettings({ updatesEngineItself: true })
    engine.start()
    await careForUpdates(now)
    expect(asked).not.toContain('engine_update_install')
    engine.stop()
    await careForUpdates(now + DAY * 2)
    expect(asked).toContain('engine_update_install')
  })
})

describe('what was agreed to', () => {
  it('does not cover a version that wants more', () => {
    const held = { ...glow(), permissions: ['readPlayback' as const], addresses: [] }
    expect(wantsNoMore(held, held)).toBe(true)
    expect(wantsNoMore({ ...held, permissions: [] }, held)).toBe(true)
    expect(wantsNoMore({ ...held, permissions: ['readPlayback', 'network'] }, held)).toBe(false)
    expect(wantsNoMore({ ...held, addresses: ['https://example.com'] }, held)).toBe(false)
    expect(wantsNoMore({ ...held, kind: 'script' }, held)).toBe(false)
  })
})
