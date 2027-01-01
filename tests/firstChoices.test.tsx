import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import shipped from '../config/settings.json'
import kept from '../config/settings-kept.json'
import { ResetSection } from '../src/settings/ResetSection'
import { readProgramFacts } from '../src/settings/programStore'
import { changeSettings, readSettings, settingsStore } from '../src/settings/settingsStore'
import { historyStore } from '../src/welcome/historyStore'
import { WelcomePage } from '../src/welcome/WelcomePage'
import { pretend } from './support/pretend'

const FIRST = 'Set your preferences'

async function beginWith(wishes: string) {
  window.history.replaceState(null, '', `/?language=en&${wishes}`)
  await pretend()
  await readSettings()
  await readProgramFacts()
}

beforeEach(() => act(() => historyStore.change({ entries: [], isKnown: false })))
afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})

describe('the first day', () => {
  it('asks once for languages and updates, and keeps the answers', async () => {
    await beginWith('empty&first')
    render(<WelcomePage />)
    await screen.findByRole('heading', { name: FIRST })
    fireEvent.click(screen.getByRole('button', { name: 'Audio: No preference' }))
    const list = await screen.findByRole('radiogroup', { name: 'Audio' })
    fireEvent.click(within(list).getByRole('radio', { name: /Japanese/ }))
    fireEvent.click(screen.getByRole('radio', { name: 'Notify' }))
    fireEvent.click(screen.getByRole('button', { name: 'Get started' }))
    await screen.findByRole('heading', { name: 'Open a video' })
    const { isSetUp, audioLanguages, checksUpdates } = settingsStore.read()
    expect({ isSetUp, audioLanguages, checksUpdates }).toEqual({
      isSetUp: true,
      audioLanguages: ['ja'],
      checksUpdates: true,
    })
  })

  it('is over for somebody who has watched something already', async () => {
    await beginWith('first')
    render(<WelcomePage />)
    await screen.findByRole('heading', { name: 'Open a video' })
    await waitFor(() => expect(settingsStore.read().isSetUp).toBe(true))
    expect(screen.queryByRole('heading', { name: FIRST })).toBeNull()
  })
})

describe('the way back to the shipped settings', () => {
  it('asks first, and leaves what somebody owns', async () => {
    await beginWith('empty')
    const own = { enginePath: 'C:\\mpv\\mpv.exe', volume: 40, extensions: { clock: {} } }
    await changeSettings({ ...own, skipSeconds: 30, theme: 'paper', animePreset: 'sharp' })
    render(<ResetSection />)
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(settingsStore.read().skipSeconds).toBe(30)
    fireEvent.click(screen.getByRole('button', { name: 'Confirm reset' }))
    await waitFor(() => expect(settingsStore.read().skipSeconds).toBe(shipped.skipSeconds))
    expect(settingsStore.read()).toMatchObject({ ...own, language: 'en', isSetUp: true })
    const back = Object.entries(shipped).filter(([name]) => !kept.includes(name))
    expect(settingsStore.read()).toMatchObject(Object.fromEntries(back))
  })

  it('keeps only settings that exist', () => {
    for (const name of kept) expect(Object.keys(shipped)).toContain(name)
  })
})
