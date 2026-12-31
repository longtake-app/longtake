import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { shell } from '../src/bridge/shell'
import { settingsStore } from '../src/settings/settingsStore'
import { readAddress } from '../src/window/addresses'
import { OpenAddress } from '../src/window/OpenAddress'
import { usePastedAddress } from '../src/window/usePastedAddress'
import { pretend } from './support/pretend'

afterEach(cleanup)

it('takes addresses the way people paste them', () => {
  expect(readAddress(' https://example.com/film.mkv ')).toBe('https://example.com/film.mkv')
  expect(readAddress('youtu.be/abc')).toBe('https://youtu.be/abc')
  expect(readAddress('rtsp://camera.local/live')).toBe('rtsp://camera.local/live')
})

it('takes nothing that opens files or builds filters', () => {
  for (const text of [
    '',
    'hello',
    'two words.com',
    'file:///C:/Windows/win.ini',
    'av://lavfi:testsrc',
    'edl://C:/secret.mkv',
    'javascript:alert(1)',
    'C:\\Films\\a.mkv',
  ]) {
    expect(readAddress(text), text).toBeNull()
  }
})

it('plays what is given, and says so when it cannot', async () => {
  await pretend()
  settingsStore.change({ language: 'en' })
  const invoke = vi.spyOn(shell(), 'invoke')
  render(<OpenAddress />)
  const field = screen.getByRole('textbox')
  fireEvent.change(field, { target: { value: 'nonsense' } })
  fireEvent.submit(field.closest('form')!)
  expect(screen.getByRole('alert')).toBeTruthy()
  fireEvent.change(field, { target: { value: 'https://example.com/a.mp4' } })
  fireEvent.submit(field.closest('form')!)
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  expect(invoke).toHaveBeenCalledWith('play_files', { files: ['https://example.com/a.mp4'] })
})

it('plays an address that is pasted, and leaves other words alone', async () => {
  await pretend()
  const invoke = vi.spyOn(shell(), 'invoke')
  const Page = () => (usePastedAddress(), null)
  render(<Page />)
  const paste = (text: string) => {
    const event = new Event('paste', { bubbles: true })
    Object.assign(event, { clipboardData: { getData: () => text } })
    window.dispatchEvent(event)
  }
  paste('example.com')
  paste('a password')
  expect(invoke).not.toHaveBeenCalled()
  paste('https://example.com/b.mp4')
  expect(invoke).toHaveBeenCalledWith('play_files', { files: ['https://example.com/b.mp4'] })
})
