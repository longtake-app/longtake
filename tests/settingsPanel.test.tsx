import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import applicationConfiguration from '../config/application.json'
import interfaceConfiguration from '../config/interface.json'
import configuration from '../config/settings-places.json'
import english from '../languages/en.json'
import type { PretendedEngine } from '../development/pretendedEngine'
import { shell } from '../src/bridge/shell'
import { trackFor } from '../src/engine/preferredLanguages'
import { engineStore, markStopped } from '../src/engine/engineStore'
import { SidePanel } from '../src/panels/SidePanel'
import { readProgramFacts } from '../src/settings/programStore'
import { changeSettings, settingsStore } from '../src/settings/settingsStore'
import { historyStore, readHistory } from '../src/welcome/historyStore'
import { closePanel, openPanel, viewStore } from '../src/window/viewStore'
import { versionsOf } from '../website/script/parts/report.mjs'
import { pretend } from './support/pretend'

let engine: PretendedEngine
const look = (words: string) =>
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: words } })
const page = (name: string) => fireEvent.click(screen.getByRole('radio', { name }))

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn()
  engine = (await pretend()).engine
  await changeSettings({ language: 'en', audioLanguages: [], subtitleLanguages: [] })
  await readProgramFacts()
  act(() => openPanel('settings'))
  render(<SidePanel />)
})

afterEach(() => {
  act(() => {
    engine.stop()
    markStopped()
    closePanel()
  })
  cleanup()
})

describe('the search of the settings', () => {
  it('leads to a page of the settings', async () => {
    look('theme')
    fireEvent.click(await screen.findByRole('button', { name: /^Theme/ }))
    await screen.findByRole('radiogroup', { name: 'Theme' })
  })

  it('knows other words, and says what needs a video', async () => {
    look('anime4k')
    const found = await screen.findByRole<HTMLButtonElement>('button', { name: /anime/i })
    expect(found.disabled).toBe(true)
    expect(found.textContent).toContain('Open a video first')
    act(() => engine.start())
    await waitFor(() => expect(found.disabled).toBe(false))
    fireEvent.click(found)
    expect(viewStore.read().panel).toBe('picture')
  })

  it('says so when there is nothing', async () => {
    look('teapot')
    await screen.findByText('No matching settings.')
  })

  it('names only what there is', () => {
    const names = Object.keys(english)
    const places = configuration.places as { label: string; also?: string }[]
    for (const { label, also } of places) {
      expect(names).toContain(label)
      if (also) expect(Object.keys(configuration.also)).toContain(also)
    }
  })
})

describe('the languages somebody wants', () => {
  const track = (id: number, lang: string) => ({ id, type: 'audio' as const, lang })

  it('are found whatever a film calls them', () => {
    const tracks = [track(1, 'eng'), track(2, 'jpn')]
    expect(trackFor(['ja', 'en'], tracks)?.id).toBe(2)
    expect(trackFor(['th', 'en'], tracks)?.id).toBe(1)
    expect(trackFor(['th'], tracks)).toBeUndefined()
  })

  it('are kept, and the film that plays changes at once', async () => {
    act(() => engine.start())
    fireEvent.click(await screen.findByRole('button', { name: 'Audio: No preference' }))
    const list = await screen.findByRole('radiogroup', { name: 'Audio' })
    fireEvent.click(within(list).getByRole('radio', { name: /Thai/ }))
    await waitFor(() => expect(settingsStore.read().audioLanguages).toEqual(['th']))
    const sound = () =>
      engineStore.read().tracks.find(({ type, selected }) => type === 'audio' && selected)
    await waitFor(() => expect(sound()?.lang).toBe('tha'))
    await screen.findByRole('button', { name: 'Fallback: No preference' })
  })
})

it('leaves the folders out of the history that somebody names', async () => {
  const films = () => historyStore.read().entries.map(({ film }) => film)
  await readHistory()
  const [first] = films()
  const folder = first!.slice(0, first!.lastIndexOf('\\'))
  const choosing = vi.spyOn(shell(), 'chooseFiles').mockResolvedValue([folder])
  const before = films()
  fireEvent.click(await screen.findByRole('button', { name: 'Add folder' }))
  await waitFor(() => expect(films()).not.toContain(first))
  expect(settingsStore.read().unrecordedFolders).toEqual([folder])
  fireEvent.click(await screen.findByRole('button', { name: 'Remove folder' }))
  await waitFor(() => expect(films()).toEqual(before))
  choosing.mockRestore()
})

it('begins a report with the versions, in an address that the program opens', async () => {
  const asked = vi.spyOn(shell(), 'invoke')
  const browser = vi.spyOn(window, 'open').mockReturnValue(null)
  page('System')
  fireEvent.click(await screen.findByRole('button', { name: 'Report a problem' }))
  const opened = () => asked.mock.calls.find(([command]) => command === 'website_open')
  await waitFor(() => expect(opened()).toBeDefined())
  const { address } = opened()![1] as { address: string }
  // `is_known` in src-tauri/src/extensions/sources/web.rs lets nothing else through.
  expect(address).toMatch(/^https:[-\w.~/:+%#]+$/)
  const [start, versions = ''] = address.split('#')
  expect(start).toBe(interfaceConfiguration.reportPages.en)
  expect(versionsOf(`#${versions}`)).toMatch(/^Longtake [\d.]+, mpv [\d.]+, Windows [\d.]+$/)
  expect(versionsOf('#<b>/1/2')).toBeNull()
  asked.mockRestore()
  browser.mockRestore()
})

it('leads to the page where somebody can support the project', async () => {
  const asked = vi.spyOn(shell(), 'invoke')
  const browser = vi.spyOn(window, 'open').mockReturnValue(null)
  page('System')
  fireEvent.click(await screen.findByRole('button', { name: 'Support Longtake' }))
  const { supportPages } = interfaceConfiguration
  expect(asked).toHaveBeenCalledWith('website_open', { address: supportPages.en })
  for (const address of Object.values(supportPages)) {
    expect(applicationConfiguration.web.hosts).toContain(new URL(address).host)
  }
  asked.mockRestore()
  browser.mockRestore()
})

it('asks one thing about updates', async () => {
  page('System')
  fireEvent.click(await screen.findByRole('radio', { name: 'Notify' }))
  await waitFor(() => expect(settingsStore.read().checksUpdates).toBe(true))
  expect(settingsStore.read().updatesProgramItself).toBe(false)
  fireEvent.click(screen.getAllByRole('radio', { name: 'Automatic' })[0]!)
  await waitFor(() => expect(settingsStore.read().updatesProgramItself).toBe(true))
  fireEvent.click(screen.getByRole('radio', { name: 'Off' }))
  await waitFor(() => expect(settingsStore.read().checksUpdates).toBe(false))
  expect(settingsStore.read().updatesProgramItself).toBe(false)
})
