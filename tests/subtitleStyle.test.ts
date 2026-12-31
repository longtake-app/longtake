import { describe, expect, it } from 'vitest'

import {
  engineColour,
  readColour,
  readStyle,
  valuesFor,
  type EngineValues,
} from '../src/subtitles/subtitleStyle'

/** As mpv gives it for a mpv.conf with a style of its own. */
const found: EngineValues = {
  'sub-font': 'Sarabun',
  'sub-font-size': 48,
  'sub-scale': 1,
  'sub-bold': true,
  'sub-color': '#FFFFFFFF',
  'sub-outline-size': 2.2,
  'sub-outline-color': '#FF101010',
  'sub-shadow-offset': 1.4,
  'sub-back-color': '#90000000',
  'sub-border-style': 'outline-and-shadow',
  'sub-ass-override': 'yes',
}

describe('the style of subtitles', () => {
  it('reads colours with the opacity in front', () => {
    expect(readColour('#C0808080').colour).toBe('#808080')
    expect(readColour('#C0808080').opacity).toBeCloseTo(0.753, 2)
    expect(readColour('#ff0000')).toEqual({ colour: '#ff0000', opacity: 1 })
    expect(engineColour('#ff8000', 0.5)).toBe('#80FF8000')
  })

  it('leaves everything of mpv.conf alone that nobody touched', () => {
    expect(valuesFor(found, {})).toEqual(found)
    expect(valuesFor(found, { scale: 1.2 })).toEqual({ ...found, 'sub-scale': 1.2 })
  })

  it('makes a box of the background, and goes back to outline and shadow', () => {
    const box = valuesFor(found, { backOpacity: 0.7 })
    expect(box).toMatchObject({
      'sub-border-style': 'background-box',
      'sub-back-color': '#B3000000',
      'sub-shadow-offset': 6,
    })
    expect(readStyle(box)).toMatchObject({ backOpacity: 0.7, shadow: 0 })
    expect(valuesFor(found, { backOpacity: 0 })).toEqual(found)
  })

  it('touches lines with a style of their own only when asked to', () => {
    expect(valuesFor(found, { overridesOwn: true })['sub-ass-override']).toBe('force')
    expect(valuesFor(found, { overridesOwn: false })['sub-ass-override']).toBe('yes')
  })
})
