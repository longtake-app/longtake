import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { Shell } from '../src/bridge/shellTypes'
import { ExtensionsPanel } from '../src/extensions/ExtensionsPanel'
import { sourceStore, type Catalogue } from '../src/extensions/extensionSources'
import { extensionStore, readExtensions } from '../src/extensions/extensionStore'
import { followWithdrawn } from '../src/extensions/withdrawn'
import { programStore } from '../src/settings/programStore'
import { settingsStore } from '../src/settings/settingsStore'
import { pretend } from './support/pretend'

const NAME = 'longtake.go-to-time'
let stop: () => void
let shell: Shell
let store: () => Promise<Catalogue>

const cards = () => screen.queryAllByRole('article').map((card) => card.textContent)
const held = () => extensionStore.read().extensions.find((each) => each.identifier === NAME)
const browse = () => act(async () => fireEvent.click(screen.getByRole('radio', { name: 'Browse' })))

beforeEach(async () => {
  shell = (await pretend()).shell
  const { invoke } = shell
  const list = await invoke<Catalogue>('catalogue_read')
  store = () => Promise.resolve(list)
  shell.invoke = <Answer,>(command: string, values?: Record<string, unknown>) =>
    command === 'catalogue_renew' ? (store() as Promise<Answer>) : invoke<Answer>(command, values)
  settingsStore.change({ language: 'en' })
  sourceStore.change({ catalogue: null, candidate: null, updates: null, isSaved: false })
  await readExtensions()
  stop = followWithdrawn()
  await act(async () => render(<ExtensionsPanel />))
})

afterEach(() => {
  stop()
  cleanup()
})

async function install() {
  const card = (await screen.findByText('Go to time')).closest('article')!
  fireEvent.click(within(card).getByRole('button', { name: 'Install' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(within(dialog).getByRole('button', { name: 'Install' }))
  await waitFor(() => expect(held()?.isEnabled).toBe(true))
}

it('is all there is in the edition of the Microsoft Store, with a way to report', async () => {
  await browse()
  expect(screen.queryByRole('heading', { name: 'Install from GitHub' })).not.toBeNull()
  act(() => programStore.change({ isFromStore: true }))
  await screen.findByText('Go to time')
  expect(screen.queryByRole('heading', { name: 'Install from GitHub' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Report a problem' })).not.toBeNull()
  act(() => programStore.change({ isFromStore: false }))
})

describe('the store', () => {
  it('is searched by words and by kind', async () => {
    const all = (await store()).entries.length
    await browse()
    await waitFor(() => expect(cards()).toHaveLength(all))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'go to' } })
    await waitFor(() => expect(cards()).toHaveLength(1))
    fireEvent.click(screen.getByRole('radio', { name: 'Scripts' }))
    await screen.findByText('No matching extensions.')
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
    await waitFor(() => expect(cards().every((text) => text?.includes('Full access'))).toBe(true))
    fireEvent.click(screen.getByRole('radio', { name: 'All' }))
    await waitFor(() => expect(cards()).toHaveLength(all))
  })

  it('shows the picture of its own that an extension brings', async () => {
    await browse()
    const card = (await screen.findByText('Go to time')).closest('article')!
    expect(card.querySelector('img')?.getAttribute('src')).toContain(`/store/pictures/${NAME}/`)
  })

  it('keeps its words while it fetches, asks and puts in', async () => {
    await browse()
    const card = (await screen.findByText('Go to time')).closest('article')!
    const button = within(card).getByRole('button', { name: 'Install' })
    const [words, titles] = [new Set<string>(), new Set<string>()]
    const watcher = new MutationObserver(() => {
      if (button.isConnected) words.add(button.textContent)
      const title = document.querySelector('dialog h2')?.textContent
      if (title) titles.add(title)
    })
    watcher.observe(document.body, { subtree: true, childList: true, characterData: true })
    fireEvent.click(button)
    const dialog = await screen.findByRole('dialog')
    expect(button.dataset.phase).not.toBe('done')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Install' }))
    await waitFor(() => expect(held()?.isEnabled).toBe(true))
    watcher.disconnect()
    expect([...titles]).toEqual(['Install "Go to time"?'])
    expect([...words].every((each) => /^(Install)+$/.test(each))).toBe(true)
  })

  it('says so when it does not answer, and shows what is known', async () => {
    store = () => Promise.reject(new Error('no network'))
    await browse()
    await screen.findByText('Could not update the list. Showing the saved version.')
    expect(cards().length).toBeGreaterThan(0)
  })

  it('tells what a script was seen to do', async () => {
    const list = await store()
    const entries = list.entries.map((entry) => ({ ...entry, reaches: ['programs' as const] }))
    store = () => Promise.resolve({ ...list, entries })
    await browse()
    const card = (await screen.findByText('Auto Crop')).closest('article')!
    await within(card).findByText('Runs other programs')
  })

  it('takes back what is harmful: it is switched off and cannot be switched on', async () => {
    await browse()
    await install()
    const list = await store()
    const withdrawn = [{ identifier: NAME }]
    const entries = list.entries.filter(({ manifest }) => manifest.identifier !== NAME)
    await act(async () => sourceStore.change({ catalogue: { ...list, entries, withdrawn } }))
    await waitFor(() => expect(held()?.isEnabled).toBe(false))
    fireEvent.click(screen.getByRole('radio', { name: 'Installed' }))
    const warning = await screen.findByText(/Removed from the store for security reasons/)
    expect(within(warning.closest('article')!).queryByRole('switch')).toBeNull()
  })
})
