import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import interfaceConfiguration from '../config/interface.json'
import { extensionStore, readExtensions } from '../src/extensions/extensionStore'
import { SidePanel } from '../src/panels/SidePanel'
import { settingsStore } from '../src/settings/settingsStore'
import { closePanel, openPanel } from '../src/window/viewStore'
import { pretend } from './support/pretend'

const NUMBERS = Array.from({ length: 12 }, (_nothing, number) => number + 1)
/** Besides the three that need no film and the button for the rest. */
const SHOWN = interfaceConfiguration.panelTabs - 4
/** With those three there is room for them in one row of signs. */
const FEW = 4
const tabs = () => within(screen.getByRole('navigation')).getAllByRole('button')
const tab = (name: string) => within(screen.getByRole('navigation')).getByRole('button', { name })

beforeEach(async () => {
  await pretend()
  settingsStore.change({ language: 'en' })
  await readExtensions()
  const sample = extensionStore.read().extensions.find(({ kind }) => kind === 'panel')!
  const extensions = NUMBERS.map((number) => ({
    ...sample,
    identifier: `example.${number}`,
    name: { en: `Panel ${number}` },
    isEnabled: true,
  }))
  extensionStore.change({ extensions })
  act(() => openPanel('settings'))
  render(<SidePanel />)
})

afterEach(() => {
  act(closePanel)
  cleanup()
  vi.restoreAllMocks()
})

it('stand in one row, and the rest waits behind one button', async () => {
  expect(tabs()).toHaveLength(interfaceConfiguration.panelTabs)
  fireEvent.click(tab('More'))
  expect(tabs()).toHaveLength(interfaceConfiguration.panelTabs + NUMBERS.length - SHOWN)
  fireEvent.click(tab('Panel 12'))
  await waitFor(() => expect(tabs()).toHaveLength(interfaceConfiguration.panelTabs))
  // The one that is open has a place in the row.
  expect(tab('Panel 12').getAttribute('aria-pressed')).toBe('true')
})

it.each([
  ['one', 30],
  ['two', 80],
])('stand in %s where a name takes %i pixels', async (rows, width) => {
  vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(width)
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(361)
  const { extensions } = extensionStore.read()
  extensionStore.change({ extensions: extensions.slice(0, FEW) })
  act(closePanel)
  await waitFor(() => expect(screen.queryByRole('navigation')).toBeNull())
  act(() => openPanel('settings'))
  const row = screen.getByRole('navigation').firstElementChild as HTMLElement
  await waitFor(() => expect(row.dataset.rows).toBe(rows))
})
