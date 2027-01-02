import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { shell } from '../src/bridge/shell'
import { engineStore, markStopped } from '../src/engine/engineStore'
import { useTaskbarProgress } from '../src/player/useTaskbarProgress'
import { settingsStore } from '../src/settings/settingsStore'
import { pretend } from './support/pretend'

let told: unknown[]
const play = (position: number, more = {}) =>
  act(() => engineStore.change({ position, duration: 200, isPaused: false, ...more }))

beforeEach(async () => {
  await pretend()
  told = []
  vi.spyOn(shell(), 'invoke').mockImplementation(async (command, values) => {
    if (command === 'taskbar_progress_show') told.push(values?.progress)
    return undefined as never
  })
  settingsStore.change({ showsTaskbarProgress: true })
})

afterEach(() => {
  act(markStopped)
  cleanup()
  vi.restoreAllMocks()
})

it('tells how far the film is, and only when that looks different', () => {
  renderHook(useTaskbarProgress)
  play(50)
  play(50.4)
  play(51)
  play(52)
  expect(told.slice(-2)).toEqual([
    { percent: 25, isPaused: false },
    { percent: 26, isPaused: false },
  ])
  play(52, { isPaused: true })
  expect(told.at(-1)).toEqual({ percent: 26, isPaused: true })
})

it('shows nothing for a broadcast, for who does not want it, and after the film', () => {
  const { unmount } = renderHook(useTaskbarProgress)
  play(50, { duration: 0 })
  expect(told.at(-1)).toBeNull()
  play(50)
  expect(told.at(-1)).not.toBeNull()
  act(() => settingsStore.change({ showsTaskbarProgress: false }))
  expect(told.at(-1)).toBeNull()
  act(() => settingsStore.change({ showsTaskbarProgress: true }))
  unmount()
  expect(told.at(-1)).toBeNull()
})
