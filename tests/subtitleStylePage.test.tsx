import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'

import { engineStore } from '../src/engine/engineStore'
import { settingsStore } from '../src/settings/settingsStore'
import { SubtitleStylePage } from '../src/subtitles/SubtitleStylePage'
import { beginStyle, forgetStyle } from '../src/subtitles/subtitleStyleStore'
import { pretend } from './support/pretend'

afterEach(() => {
  act(forgetStyle)
  cleanup()
})

it('keeps the buttons of the background in place when the shadow comes', async () => {
  const { engine } = await pretend()
  settingsStore.change({ language: 'en' })
  act(() => engine.start(0))
  await act(beginStyle)
  render(<SubtitleStylePage onBack={() => undefined} />)
  fireEvent.click(await screen.findByRole('radio', { name: 'Box' }))
  await waitFor(() => expect(screen.queryByText('Shadow')).toBeNull())
  const less = screen.getByRole('button', { name: 'Background −' })
  for (let step = 0; step < 20; step += 1) fireEvent.click(less)
  const shadow = await screen.findByText('Shadow')
  const place = less.compareDocumentPosition(shadow)
  expect(place & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  act(() => engine.stop())
})

it('shows a sample only where the film says nothing', async () => {
  const { engine } = await pretend()
  settingsStore.change({ language: 'en' })
  act(() => engine.start(0))
  await act(beginStyle)
  const isSilent = () => {
    const { container } = render(<SubtitleStylePage onBack={() => undefined} />)
    const sample = container.querySelector<HTMLElement>('[data-silent]')!.dataset.silent
    cleanup()
    return sample
  }
  expect(isSilent()).toBe('true')
  act(() => engineStore.change({ firstLines: 1 }))
  expect(isSilent()).toBe('false')
  act(() => engine.stop())
})
