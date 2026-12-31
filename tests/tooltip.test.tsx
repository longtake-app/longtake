import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { IconButton } from '../src/components/IconButton'
import { TooltipLayer } from '../src/components/TooltipLayer'
import { Pin } from 'lucide-react'

const rest = () => act(() => vi.advanceTimersByTime(1000))
const isExplained = () => document.querySelector('[popover]')?.textContent === 'Keep on topT'

beforeEach(() => {
  vi.useFakeTimers()
  const press = vi.fn()
  render(
    <>
      <IconButton icon={Pin} label="Keep on top" action="toggleStaysOnTop" onPress={press} />
      <p>elsewhere</p>
      <TooltipLayer />
    </>,
  )
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('explains what the pointer rests on, with its key, and not what it passes by', () => {
  const button = screen.getByRole('button')
  fireEvent.pointerOver(button)
  expect(isExplained()).toBe(false)
  rest()
  expect(isExplained()).toBe(true)
  fireEvent.pointerOver(screen.getByText('elsewhere'))
  expect(isExplained()).toBe(false)
})

it('goes away with a press and stays away until the pointer comes back', () => {
  const button = screen.getByRole('button')
  fireEvent.pointerOver(button)
  rest()
  fireEvent.pointerDown(button)
  // The page moved under the pointer, which still stands on the same button.
  fireEvent.pointerOver(button)
  rest()
  expect(isExplained()).toBe(false)
  fireEvent.pointerOver(screen.getByText('elsewhere'))
  fireEvent.pointerOver(button)
  rest()
  expect(isExplained()).toBe(true)
})

it('goes when the window changes its size, for its place would be the old one', () => {
  fireEvent.pointerOver(screen.getByRole('button'))
  rest()
  act(() => void window.dispatchEvent(new Event('resize')))
  expect(isExplained()).toBe(false)
})

it('is placed only once it has a size, so that it never leaves the window', () => {
  let isOpen = false
  const bubble = document.querySelector<HTMLElement>('[popover]')!
  bubble.showPopover = () => void (isOpen = true)
  bubble.hidePopover = () => void (isOpen = false)
  Object.defineProperty(bubble, 'offsetWidth', { get: () => (isOpen ? 300 : 0) })
  const button = screen.getByRole('button')
  const { closest } = button
  const described = closest.call(button, '[data-tip]') as HTMLElement
  const edge = window.innerWidth
  described.getBoundingClientRect = () => new DOMRect(edge - 30, 200, 24, 24)
  fireEvent.pointerOver(button)
  rest()
  const left = Number.parseFloat(bubble.style.translate)
  expect(left + 300).toBeLessThan(edge)
})
