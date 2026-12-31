import { describe, expect, it } from 'vitest'

import { shareOfPicture } from '../src/player/shareOfPicture'

describe('where the glass of a panel begins in the picture', () => {
  it('is the same place when the picture fills the window', () => {
    expect(shareOfPicture(0.7, { w: 1000, h: 500, ml: 0, mr: 0, mb: 0 })).toBeCloseTo(0.7)
    expect(shareOfPicture(0.7, null)).toBe(0.7)
  })

  it('counts the black beside the picture', () => {
    const screen = { w: 1000, h: 500, ml: 200, mr: 200, mb: 0 }
    expect(shareOfPicture(0.5, screen)).toBeCloseTo(0.5)
    expect(shareOfPicture(0.65, screen)).toBeCloseTo(0.75)
    expect(shareOfPicture(0.9, screen)).toBe(1)
    expect(shareOfPicture(0.1, screen)).toBe(0)
  })
})
