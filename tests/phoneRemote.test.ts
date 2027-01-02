import { beforeEach, expect, it, vi } from 'vitest'

import phoneConfiguration from '../config/phone.json'
import { shell } from '../src/bridge/shell'
import { engineStore, markStopped } from '../src/engine/engineStore'
import { followPhones, hideCode, phoneStore, showCode } from '../src/phone/phoneStore'
import { sceneNow } from '../src/phone/phoneScene'
import type { Order } from '../src/phone/phoneTypes'
import { settingsStore } from '../src/settings/settingsStore'
import { readHistory } from '../src/welcome/historyStore'
import type { PretendedEngine } from '../development/pretendedEngine'
import { pretend } from './support/pretend'

let engine: PretendedEngine
const phone = [{ number: 1, device: 'android', isHere: true }]
const order = (wanted: Order) => engine.listeners.get('phone-order')?.(wanted)
const asked = () => engine.asked.map((command) => command.join(' '))

beforeEach(async () => {
  engine = (await pretend()).engine
  settingsStore.change({ language: 'en' })
  phoneStore.change({ phones: [], code: null })
  await followPhones()
  return () => {
    engine.stop()
    markStopped()
  }
})

it('a phone is shown names and never where something lies', async () => {
  await readHistory()
  const home = sceneNow()
  expect(home.film).toBeNull()
  expect(home.history.length).toBeGreaterThan(0)
  engine.start(100)
  const { film } = sceneNow()
  expect(film?.title).toBeTruthy()
  expect(film?.queue.length).toBeGreaterThan(1)
  for (const scene of [home, sceneNow()]) expect(JSON.stringify(scene)).not.toMatch(/[A-Z]:|\\\\/)
})

it('a path in the name of a track or of a film stays here too', () => {
  engine.start(100)
  const secret = 'D:\\Private\\Somebody\\words.srt'
  const [track] = engineStore.read().tracks.filter(({ type }) => type === 'sub')
  const tracks = [{ ...track!, title: secret, external: true }]
  const queue = [{ filename: 'D:\\Private\\Somebody\\film.mkv', current: true }]
  engineStore.change({ tracks, queue, title: 'D:\\Private\\Somebody\\film.mkv' })
  expect(JSON.stringify(sceneNow())).not.toMatch(/Private|Somebody/)
})

it('does what the phone asks for', () => {
  engine.start(100)
  order({ kind: 'togglePlaying' })
  order({ kind: 'seekBy', seconds: -10 })
  order({ kind: 'setVolume', volume: 400 })
  expect(asked().some((command) => command.includes('pause'))).toBe(true)
  expect(asked().some((command) => command.startsWith('seek -10'))).toBe(true)
  expect(asked()).toContain('set_property volume 100')
})

it('does nothing with what is not there', () => {
  engine.start(100)
  const before = asked().length
  order({ kind: 'playQueued', place: 999 })
  order({ kind: 'chooseSound', track: 999 })
  order({ kind: 'chooseSubtitles', track: 999 })
  order({ kind: 'playAgain', identifier: 'C:\\Windows\\win.ini' })
  expect(asked()).toHaveLength(before)
  engine.stop()
  markStopped()
  order({ kind: 'togglePlaying' })
  expect(asked()).toHaveLength(before)
})

it('a live film has no place to go to', () => {
  engine.start(100)
  engineStore.change({ duration: 0 })
  expect(sceneNow().film?.duration).toBe(0)
  const before = asked().length
  order({ kind: 'seekTo', seconds: 50 })
  expect(asked()).toHaveLength(before)
})

it('tells nobody anything until somebody asked for a phone', async () => {
  vi.useFakeTimers()
  const invoke = vi.spyOn(shell(), 'invoke')
  const told = () => invoke.mock.calls.filter(([name]) => name === 'phone_tell').length
  engine.start(100)
  await vi.advanceTimersByTimeAsync(3000)
  expect(told()).toBe(0)
  engine.listeners.get('phone-news')?.(phone)
  expect(told()).toBe(1)
  // The phone counts on by itself: a film that simply plays is not told ten times a second.
  await vi.advanceTimersByTimeAsync(3000)
  expect(told()).toBeLessThan(5)
  engine.stop()
  vi.useRealTimers()
})

it('renews a code while it is looked at, and puts it away when it was used or left', async () => {
  vi.useFakeTimers()
  const invoke = vi.spyOn(shell(), 'invoke')
  const times = (wanted: string) => invoke.mock.calls.filter(([name]) => name === wanted).length
  const shown = showCode()
  await vi.advanceTimersByTimeAsync(3000)
  await shown
  expect(phoneStore.read().code).not.toBeNull()
  await vi.advanceTimersByTimeAsync(phoneConfiguration.offerSeconds * 1000)
  expect(times('phone_show')).toBe(2)
  engine.listeners.get('phone-news')?.(phone)
  expect(phoneStore.read().code).toBeNull()
  expect(times('phone_hide')).toBe(1)
  await hideCode()
  await vi.advanceTimersByTimeAsync(phoneConfiguration.offerSeconds * 2000)
  expect(times('phone_show')).toBe(2)
  vi.useRealTimers()
})
