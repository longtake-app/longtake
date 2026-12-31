import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { PretendedEngine } from '../development/pretendedEngine'
import { ExtensionsPanel } from '../src/extensions/ExtensionsPanel'
import { closeCandidate, sourceStore } from '../src/extensions/extensionSources'
import { extensionStore, readExtensions } from '../src/extensions/extensionStore'
import { settingsStore } from '../src/settings/settingsStore'
import { pretend } from './support/pretend'

let engine: PretendedEngine
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const held = (identifier: string) =>
  extensionStore.read().extensions.find((each) => each.identifier === identifier)

beforeEach(async () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  engine = (await pretend()).engine
  settingsStore.change({ language: 'en' })
  closeCandidate()
  sourceStore.change({ updates: null })
  extensionStore.change({ needsRestart: false })
  await readExtensions()
  await act(async () => render(<ExtensionsPanel />))
})

afterEach(() => {
  act(() => engine.stop())
  cleanup()
})

const discover = () => fireEvent.click(screen.getByRole('radio', { name: 'Browse' }))
const dialog = () => screen.findByRole('dialog')

describe('the list', () => {
  it('adds one only after the person has seen what it may do', async () => {
    discover()
    const card = screen.getByText('Auto Crop').closest('article')!
    fireEvent.click(within(card).getByRole('button', { name: 'Install' }))
    const asked = await dialog()
    expect(held('catalogue.autocrop')).toBeUndefined()
    expect(asked.textContent).toContain('full access to this PC')
    fireEvent.click(within(asked).getByRole('button', { name: 'Install' }))
    await within(card).findByText('Installed')
    expect(held('catalogue.autocrop')?.isEnabled).toBe(true)
  })
})

describe('a project on GitHub', () => {
  it('lets one of several be chosen', async () => {
    discover()
    const field = screen.getByRole('textbox')
    fireEvent.change(field, { target: { value: 'somebody/night-tools' } })
    fireEvent.submit(field.closest('form')!)
    const choice = await screen.findByRole('radio', { name: 'shaders/Paper.glsl' })
    fireEvent.click(choice)
    await screen.findByText('Install "Paper"?')
    expect((await dialog()).textContent).toContain('Modify the picture only')
  })

  it('says why nothing came', async () => {
    discover()
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'nonsense' } })
    fireEvent.click(button('Get'))
    expect((await screen.findByRole('alert')).textContent).toContain('not the address of a project')
    expect(sourceStore.read().fetching).toBeNull()
  })
})

describe('updates', () => {
  it('are looked for only when asked, and leave the switch as it was', async () => {
    expect(sourceStore.read().updates).toBeNull()
    act(() => engine.start())
    fireEvent.click(button('Check for updates'))
    await screen.findByText('Version v0.5 is available')
    fireEvent.click(button('Update'))
    fireEvent.click(within(await dialog()).getByRole('button', { name: 'Replace' }))
    // An effect that is in use is read again only when the film is opened again.
    await screen.findByRole('button', { name: 'Reopen now' })
    expect(held('example.film-glow')).toMatchObject({ version: 'v2.1', isEnabled: true })
    expect(screen.queryByText('Version v0.5 is available')).toBeNull()
  })
})
