import { describe, expect, it } from 'vitest'

import { readProperties } from '../src/engine/readProperties'
import { secondPlace } from '../src/player/secondPlace'

const words = { lines: 1, size: 50, scale: 1 }
const screen = { w: 1544, h: 903, ml: 0, mr: 0, mt: 18, mb: 18 }
const BAR = 46 / 602

describe('the second subtitles', () => {
  it('stand clear of the edge, and below the bar while it is shown', () => {
    const resting = secondPlace(words, screen, 0)
    const line = 7.4
    expect(resting).toBeGreaterThan(line)
    expect(secondPlace(words, screen, BAR) - resting).toBeCloseTo((BAR - 18 / 903) * 100, 0)
  })

  it('have room for every line, and for larger letters', () => {
    const one = secondPlace(words, screen, BAR)
    expect(secondPlace({ ...words, lines: 2 }, screen, BAR) - one).toBeCloseTo(7.4, 0)
    expect(secondPlace({ ...words, scale: 2 }, screen, BAR) - one).toBeCloseTo(7.4, 0)
  })

  it('need no more room where the film begins below the bar', () => {
    const beside = { ...screen, mr: 587, mt: 183, mb: 183 }
    expect(secondPlace(words, beside, BAR)).toBe(secondPlace(words, beside, 0))
  })

  it('are counted in lines', () => {
    expect(readProperties({ 'secondary-sub-text': 'one\ntwo' }).secondLines).toBe(2)
    expect(readProperties({ 'secondary-sub-text': '' }).secondLines).toBe(0)
  })
})
