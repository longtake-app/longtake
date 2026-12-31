import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'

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
