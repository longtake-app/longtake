import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { PretendedEngine } from '../development/pretendedEngine'
import { SidePanel } from '../src/panels/SidePanel'
import { settingsStore } from '../src/settings/settingsStore'
import { closePanel, openPanel, type PanelName } from '../src/window/viewStore'
import { pretend } from './support/pretend'

let engine: PretendedEngine
const scrolled = vi.fn()

/** The page that scrolls around something that stands on it. */
const pageAround = (element: HTMLElement) => {
  const page = element.closest<HTMLElement>('[class*="page"]:not([style])')
  if (!page) throw new Error('nothing scrolls here')
  return page
}
const go = (panel: PanelName) => act(async () => openPanel(panel))
const pageOf = async (words: string) => pageAround(await screen.findByText(words))

function scroll(page: HTMLElement, pixels: number) {
  page.scrollTop = pixels
  fireEvent.scroll(page)
}

beforeEach(async () => {
  Element.prototype.scrollIntoView = scrolled as never
  engine = (await pretend()).engine
  settingsStore.change({ language: 'en' })
  act(() => engine.start(0))
  render(<SidePanel />)
})

afterEach(() => {
  act(() => {
    engine.stop()
    closePanel()
  })
  cleanup()
})

describe('the pages of the panel', () => {
  it('scroll each by itself, and are found where they were left', async () => {
    await go('queue')
    scroll(await pageOf('Chapters'), 120)
    await go('cast')
    expect((await pageOf('Search again')).scrollTop).toBe(0)
    await waitFor(() => expect(screen.queryByText('Chapters')).toBeNull())
    await go('queue')
    expect((await pageOf('Chapters')).scrollTop).toBe(120)
  })

  it('begin at the top: no page scrolls by itself', async () => {
    await go('queue')
    await pageOf('Chapters')
    expect(scrolled).not.toHaveBeenCalled()
  })

  it('come back with the view that was open', async () => {
    await go('settings')
    fireEvent.click(await screen.findByRole('radio', { name: 'Appearance' }))
    scroll(await pageOf('Theme'), 80)
    await go('queue')
    await waitFor(() => expect(screen.queryByText('Theme')).toBeNull())
    await go('settings')
    expect((await pageOf('Theme')).scrollTop).toBe(80)
  })

  it('begin anew when the panel was closed', async () => {
    await go('queue')
    scroll(await pageOf('Chapters'), 120)
    act(closePanel)
    await waitFor(() => expect(screen.queryByText('Chapters')).toBeNull())
    await go('queue')
    expect((await pageOf('Chapters')).scrollTop).toBe(0)
  })
})
