import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'

import { Application } from '../src/Application'
import { markStopped } from '../src/engine/engineStore'
import { presenceStore } from '../src/window/presence'
import { pretend } from './support/pretend'

afterEach(() => {
  act(markStopped)
  cleanup()
})

it('leaves the controls alone when the pointer goes from the film to the bar', async () => {
  const { engine } = await pretend()
  render(<Application />)
  act(() => engine.start())
  const film = await waitFor(() => document.querySelector('[data-controls]')!)
  const bar = document.querySelector('header[data-shown]')!
  fireEvent.pointerMove(film)
  fireEvent.pointerLeave(film, { relatedTarget: bar })
  expect(presenceStore.read().isAwake).toBe(true)
  fireEvent.pointerLeave(bar, { relatedTarget: film })
  expect(presenceStore.read().isAwake).toBe(true)
  fireEvent.pointerLeave(film, { relatedTarget: null })
  expect(presenceStore.read().isAwake).toBe(false)
  fireEvent.pointerMove(bar)
  expect(presenceStore.read().isAwake).toBe(true)
  act(() => engine.stop())
})
