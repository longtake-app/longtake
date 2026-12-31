import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ColourChoice } from '../src/components/ColourChoice'
import { colourOf, shadeOf } from '../src/components/colourShades'
import { settingsStore } from '../src/settings/settingsStore'

const given = vi.fn()
function Page() {
  const [colour, setColour] = useState('#ffffff')
  const choose = (next: string) => {
    given(next)
    setColour(next)
  }
  return (
    <>
      <ColourChoice
        label="Text color"
        colours={['#ffffff', '#ffe45c']}
        chosen={colour}
        onChoose={choose}
      />
      <button type="button" onClick={() => setColour('#0000ff')}>
        preset
      </button>
    </>
  )
}
const hue = () => screen.getByRole('slider', { name: 'Hue' })

beforeEach(() => {
  given.mockClear()
  settingsStore.change({ language: 'en' })
  render(<Page />)
  fireEvent.click(screen.getByRole('button', { name: 'Custom color' }))
})
afterEach(cleanup)

describe('a shade', () => {
  it('is the same colour again, whatever the colour', () => {
    for (const colour of ['#000000', '#ffffff', '#4766fa', '#ffe45c', '#0b7a53', '#ff00fe']) {
      expect(colourOf(shadeOf(colour))).toBe(colour)
    }
  })

  it('of grey keeps the hue that was there', () => {
    expect(shadeOf('#808080', 210).hue).toBe(210)
  })
})

describe('the picker', () => {
  it('gives the last colour of a movement', async () => {
    const field = screen.getByRole('slider', { name: 'Saturation and brightness' })
    for (let press = 0; press < 50; press += 1) fireEvent.keyDown(field, { key: 'ArrowRight' })
    await waitFor(() => expect(given).toHaveBeenLastCalledWith('#ff0000'))
    expect(given.mock.calls.length).toBeLessThan(50)
    expect(screen.getByDisplayValue('#ff0000')).toBeTruthy()
  })

  it('goes where a colour was chosen elsewhere', async () => {
    act(() => screen.getByText('preset').click())
    await waitFor(() => expect(hue().getAttribute('aria-valuenow')).toBe('240'))
  })
})
