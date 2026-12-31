import { describe, expect, it } from 'vitest'

import { kindOf, sectionAt, sectionsOf } from '../src/engine/chapters'
import { pictureFacts, sizeName } from '../src/engine/pictureFacts'
import { chosenSubtitles, describeTrack } from '../src/engine/tracks'
import { filtersForScreen } from '../src/engine/trueHdr'

const TRUE_HDR = { name: 'd3d11vpp', enabled: true, params: { 'nvidia-true-hdr': '' } }

describe('chapters', () => {
  it('knows intros and endings by the names that releases give them', () => {
    expect(['OP', 'Opening', 'Intro', 'op 1'].map(kindOf)).toEqual(Array(4).fill('introduction'))
    expect(['ED', 'Ending', 'Credits'].map(kindOf)).toEqual(Array(3).fill('ending'))
    expect(['Part A', 'Hope', 'Education', undefined].map(kindOf)).toEqual(Array(4).fill(null))
  })

  it('covers the whole film, also before the first chapter', () => {
    const sections = sectionsOf([{ title: 'Part A', time: 90 }], 1400)
    expect(sections.map(({ start, end }) => [start, end])).toEqual([
      [0, 90],
      [90, 1400],
    ])
    expect(sectionAt(sections, 90)?.title).toBe('Part A')
    expect(sectionsOf([], 0)).toEqual([])
  })
})

describe('picture facts', () => {
  it('calls a film in cinema width by its real size', () => {
    expect(sizeName({ w: 3840, h: 1600 })).toBe('4K')
    expect(sizeName({ w: 1920, h: 800 })).toBe('1080p')
    expect(sizeName(null)).toBeNull()
  })

  it('tells HDR of the film from HDR that the graphics card makes', () => {
    const kinds = (gamma: string, filters: (typeof TRUE_HDR)[]) =>
      pictureFacts({ video: { gamma }, shaders: [], filters }).map((fact) => fact.kind)
    expect(kinds('pq', [])).toEqual(['hdr'])
    expect(kinds('bt.1886', [TRUE_HDR])).toEqual(['madeHdr'])
    expect(kinds('bt.1886', [{ ...TRUE_HDR, enabled: false }])).toEqual([])
  })
})

describe('RTX HDR and the screen', () => {
  const other = { name: 'scale', enabled: true }

  it('rests on a screen without HDR and leaves other filters alone', () => {
    const resting = filtersForScreen([other, TRUE_HDR], false)
    expect(resting).toEqual([other, { ...TRUE_HDR, enabled: false }])
    expect(filtersForScreen(resting!, false)).toBeNull()
  })

  it('comes back when the screen is switched to HDR', () => {
    expect(filtersForScreen([{ ...TRUE_HDR, enabled: false }], true)).toEqual([TRUE_HDR])
    expect(filtersForScreen([TRUE_HDR], true)).toBeNull()
    expect(filtersForScreen([other], false)).toBeNull()
  })
})

describe('tracks', () => {
  it('names a track by its language, then by its title', () => {
    const track = { id: 3, type: 'sub', lang: 'tha', title: 'Signs', codec: 'ass' } as const
    expect(describeTrack(track, 'en', 'Track')).toEqual({ main: 'Thai', details: ['Signs', 'ASS'] })
    expect(describeTrack({ id: 3, type: 'sub', lang: 'und' }, 'en', 'Track').main).toBe('Track 3')
  })

  it('tells the two lines of subtitles apart', () => {
    const tracks = [
      { id: 1, type: 'sub', selected: true, 'main-selection': 1 },
      { id: 2, type: 'sub', selected: true, 'main-selection': 0 },
    ] as const
    expect(chosenSubtitles([...tracks])?.id).toBe(2)
    expect(chosenSubtitles([...tracks], 1)?.id).toBe(1)
  })
})
