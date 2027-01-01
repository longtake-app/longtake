import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { shell } from '../src/bridge/shell'
import { engineUpdateStore } from '../src/settings/engineUpdate'
import { programStore, readProgramFacts } from '../src/settings/programStore'
import { settingsStore } from '../src/settings/settingsStore'
import { EngineMissing } from '../src/welcome/EngineMissing'
import { viewStore } from '../src/window/viewStore'
import { pretend } from './support/pretend'

const COMMAND = /winget install/

beforeEach(async () => {
  window.history.replaceState(null, '', '/?missing')
  await pretend()
  settingsStore.change({ language: 'en' })
  engineUpdateStore.change({ found: null, isWorking: false, problem: null })
  await readProgramFacts()
  render(<EngineMissing />)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.history.replaceState(null, '', '/')
})

describe('a PC without mpv', () => {
  it('gets it with one press, and nothing has to be typed', async () => {
    expect(programStore.read().engine).toBeNull()
    expect(screen.queryByText(COMMAND)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Install mpv' }))
    await waitFor(() => expect(programStore.read().engine).not.toBeNull())
  })

  it('is told why it did not work, and what can be typed instead', async () => {
    vi.spyOn(shell(), 'invoke').mockRejectedValueOnce('winget: program not found')
    fireEvent.click(screen.getByRole('button', { name: 'Install mpv' }))
    expect((await screen.findByRole('alert')).textContent).toContain('winget: program not found')
    expect(screen.getByText(COMMAND)).toBeTruthy()
    expect(programStore.read().engine).toBeNull()
  })

  it('can choose a language and get a new version before there is an mpv', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(viewStore.read().panel).toBe('settings')
  })
})
