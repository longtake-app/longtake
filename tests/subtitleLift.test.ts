import { beforeEach, describe, expect, it, vi } from 'vitest'

import { hearPlace, liftStore, placeSubtitles } from '../src/player/subtitleLift'
import { pretend } from './support/pretend'

const own = () => liftStore.read().own

beforeEach(async () => {
  vi.useFakeTimers()
  vi.setSystemTime(Date.now() + 60_000)
  await pretend()
  liftStore.change({ own: 100, lift: 0 })
  return () => vi.useRealTimers()
})

describe('the place of the subtitles', () => {
  it('does not wander when mpv repeats late what was given to it', () => {
    for (const lift of [19, 7, 1, 12, 19]) {
      liftStore.change({ lift })
      placeSubtitles(own())
    }
    for (const late of [99, 88, 81]) hearPlace(late)
    expect(own()).toBe(100)
  })

  it('follows the person, who moves them with a key of mpv', () => {
    liftStore.change({ lift: 19 })
    placeSubtitles(100)
    hearPlace(80)
    expect(own()).toBe(99)
    vi.advanceTimersByTime(5000)
    hearPlace(81)
    expect(own()).toBe(100)
  })
})
