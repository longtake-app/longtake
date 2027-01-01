import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import sampleFilm from '../development/sampleFilm.json'
import type { PretendedEngine } from '../development/pretendedEngine'
import { Application } from '../src/Application'
import { shell } from '../src/bridge/shell'
import { engineStore, markStopped } from '../src/engine/engineStore'
import { readExtensions } from '../src/extensions/extensionStore'
import { readProgramFacts } from '../src/settings/programStore'
import { settingsStore } from '../src/settings/settingsStore'
import { liftStore, roomBelow } from '../src/player/subtitleLift'
import { closePanel } from '../src/window/viewStore'
import { pretend } from './support/pretend'

let engine: PretendedEngine
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const play = (position?: number) => act(() => engine.start(position))
const asked = () => engine.asked.map((command) => command.join(' '))

beforeEach(async () => {
  // Not the pictures of the screen: one that is asked for and never comes would stop all motion.
  const toFake = ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] as const
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: [...toFake] })
  const wish = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }
  vi.stubGlobal('matchMedia', () => wish)
  // As the web view does it since its version 140: these give something back.
  Element.prototype.scrollIntoView = vi.fn(() => Promise.resolve()) as never
  engine = (await pretend()).engine
  settingsStore.change({ language: 'en' })
  await readProgramFacts()
  await readExtensions()
  // Twice, as in development: whatever an effect does has to be undone by its own end.
  render(<Application />, { wrapper: StrictMode })
})

afterEach(() => {
  act(() => {
    engine.stop()
    markStopped()
    closePanel()
  })
  cleanup()
  vi.useRealTimers()
})

describe('the window', () => {
  it('begins with what was watched, and a press goes on with it', async () => {
    fireEvent.click(await screen.findByRole('button', { name: /Gran Dillama/ }))
    expect(button(/^Pause/)).toBeTruthy()
  })

  it('goes back to the first page with one press, though mpv still talks', async () => {
    play()
    const asksShell = vi.spyOn(shell(), 'invoke')
    fireEvent.click(button('Back to home'))
    const last = { properties: { 'time-pos': 12 }, events: [{ event: 'end-file' }] }
    act(() => engine.listeners.get('engine-news')?.(last))
    expect(engineStore.read().isRunning).toBe(false)
    expect(button('Open files')).toBeTruthy()
    await waitFor(() => expect(asksShell.mock.calls.at(-1)?.[0]).toBe('history_list'))
    const order = asksShell.mock.calls.map(([name]) => name)
    expect(order.lastIndexOf('history_list')).toBeGreaterThan(order.indexOf('stop_playing'))
    play()
    expect(button(/^Pause/)).toBeTruthy()
  })

  it('is no browser: nothing reloads, prints or zooms it, and its own keys still work', () => {
    const press = (key: string, more = {}) =>
      fireEvent.keyDown(window, { key, code: key, cancelable: true, ...more })
    // False says that the browser may not do what it usually does.
    expect(press('F5')).toBe(false)
    for (const letter of ['r', 'R', 'p', '+']) expect(press(letter, { ctrlKey: true })).toBe(false)
    expect(press('ArrowLeft', { altKey: true })).toBe(false)
    expect(fireEvent.wheel(window, { ctrlKey: true, cancelable: true })).toBe(false)
    expect(fireEvent.contextMenu(document.body)).toBe(false)
    play()
    press('F5')
    expect(asked()).toContain('keypress F5')
  })

  it('goes back to the start page', () => {
    play()
    fireEvent.click(button('Back to home'))
    expect(screen.getByText('Open a video')).toBeTruthy()
  })
})

describe('the controls', () => {
  it('let every film of the queue be reached', () => {
    play()
    expect(button('Next')).toHaveProperty('disabled', false)
    expect(button('Previous')).toHaveProperty('disabled', false)
  })

  it('offer to skip an intro, and only then', async () => {
    play(15)
    fireEvent.click(button(/Skip intro/))
    expect(asked()).toContain('seek 24 absolute+exact')
    act(() => engine.answer(['seek', 200, 'absolute']))
    // It fades away first, so it is gone a moment later.
    await waitFor(() => expect(screen.queryByRole('button', { name: /Skip/ })).toBeNull())
  })

  it('offer the next one near the end', async () => {
    play(1405)
    expect(screen.getByText('Up next')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Skip preview/ })).toBeNull()
    fireEvent.click(button('Dismiss'))
    await waitFor(() => expect(screen.queryByText('Up next')).toBeNull())
  })

  it('lift the subtitles while they are shown, and no higher than asked for', async () => {
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(96)
    vi.stubGlobal('innerHeight', 960)
    play()
    fireEvent.pointerMove(window)
    await waitFor(() => expect(engineStore.read().subtitlePosition).toBe(90))
    expect(liftStore.read().lift).toBe(10)
    fireEvent.click(button('Back to home'))
    await waitFor(() => expect(liftStore.read().lift).toBe(0))
    height.mockRestore()
  })

  it('let a wheel go sideways through the film, and up and down through the sound', () => {
    play(200)
    const turn = (deltaX: number, deltaY: number, on: Element) =>
      fireEvent.wheel(on, { deltaX, deltaY })
    const film = document.querySelector('[class*=surface]')!
    const bar = screen.getByRole('slider', { name: 'Seek bar' })
    const { volume } = engineStore.read()
    turn(100, 0, film)
    expect(engineStore.read().position).toBe(205)
    turn(-100, 3, film)
    expect(engineStore.read().position).toBe(200)
    turn(100, 0, bar)
    expect(engineStore.read().position).toBe(205)
    expect(engineStore.read().volume).toBe(volume)
    for (let count = 0; count < 5; count += 1) turn(15, 0, film)
    expect(engineStore.read().position).toBe(210)
    turn(0, 100, film)
    expect(engineStore.read().volume).toBe(volume - 5)
  })

  it('answer to keys', () => {
    play(500)
    fireEvent.keyDown(window, { code: 'Space', key: ' ' })
    expect(engineStore.read().isPaused).toBe(true)
    fireEvent.keyDown(window, { code: 'Digit5', key: '5' })
    expect(engineStore.read().position).toBe(sampleFilm.duration / 2)
    fireEvent.keyDown(window, { code: 'F9', key: 'F9' })
    expect(asked()).toContain('keypress F9')
    fireEvent.keyDown(window, { code: 'KeyQ', key: 'q' })
    expect(asked()).not.toContain('keypress q')
  })
})

describe('the room below a film', () => {
  it('counts only beside a panel, where plain subtitles stay inside the picture', () => {
    expect(roomBelow({ w: 1280, h: 750, ml: 0, mr: 390, mb: 150 })).toBe(0.2)
    expect(roomBelow({ w: 1280, h: 750, ml: 0, mr: 0, mb: 150 })).toBe(0)
    expect(roomBelow(null)).toBe(0)
  })
})

describe('the side panel', () => {
  it('opens every one of its parts', () => {
    play()
    fireEvent.click(button('Queue'))
    const tabs = within(screen.getByRole('navigation')).getAllByRole('button')
    expect(tabs.length).toBeGreaterThan(5)
    for (const tab of tabs) {
      fireEvent.click(tab)
      expect(screen.queryByText(/encountered a problem/), tab.ariaLabel ?? '').toBeNull()
    }
  })

  it('switches an extension, and says when that needs a new start', async () => {
    play()
    fireEvent.click(button('Extensions'))
    await act(async () => fireEvent.click(screen.getByRole('switch', { name: 'uosc' })))
    expect(screen.getByRole('switch', { name: 'uosc' }).ariaChecked).toBe('true')
    expect(button('Reopen now')).toBeTruthy()
  })

  it('repeats a part between two marks, until it is told to stop', () => {
    play(300)
    fireEvent.click(button('Queue'))
    fireEvent.click(button('Set start'))
    act(() => engine.answer(['seek', 320, 'absolute']))
    fireEvent.click(button('Set end'))
    const { repeatFrom, repeatUntil } = engineStore.read()
    expect([repeatFrom, repeatUntil]).toEqual([300, 320])
    fireEvent.click(button('Clear'))
    expect(engineStore.read().repeatFrom).toBeNull()
  })

  it('changes how subtitles look, and goes back to mpv.conf', async () => {
    play()
    fireEvent.click(button('Audio and subtitles'))
    fireEvent.click(button('Subtitle appearance'))
    const [sample] = await screen.findAllByText(/The last train/)
    fireEvent.click(await screen.findByRole('radio', { name: 'Yellow' }))
    expect(asked()).toContain('set_property sub-color #FFFFE45C')
    expect(sample!.closest('p')!.style.color).toBe('rgb(255, 228, 92)')
    await waitFor(() => expect(button('Restore mpv.conf values')).toHaveProperty('disabled', false))
    fireEvent.click(button('Restore mpv.conf values'))
    expect(asked().at(-1)).toMatch(/^set_property sub-/)
    expect(asked()).toContain('set_property sub-color #FFFFFFFF')
  })

  it('chooses subtitles and a second line of them', () => {
    play()
    fireEvent.click(button('Audio and subtitles'))
    const opener = button(/^Secondary subtitles/)
    fireEvent.click(opener)
    const second = opener.closest('section')!
    fireEvent.click(within(second).getAllByRole('radio', { name: /English/ })[0]!)
    expect(asked()).toContain('set_property secondary-sid 2')
  })
})
