import { describe, expect, it } from 'vitest'

import { kindOf, sectionAt, sectionsOf } from '../src/engine/chapters'
import { colourBits, pictureFacts, sizeName } from '../src/engine/pictureFacts'
import { codecName, isLossless } from '../src/engine/codecs'
import { bitRateName, soundName } from '../src/engine/soundFacts'
import { isMachineMade, purposeOf, regionOf } from '../src/engine/trackFacts'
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

describe('quality', () => {
  const sound = (codec: string, more = {}) => ({ id: 1, type: 'audio' as const, codec, ...more })

  it('calls a codec what people call it, and finds what hides in its profile', () => {
    expect(codecName(sound('eac3'))).toBe('Dolby Digital Plus')
    expect(codecName(sound('truehd', { 'codec-profile': 'Dolby TrueHD + Dolby Atmos' }))).toBe(
      'Dolby Atmos',
    )
    expect(codecName(sound('pcm_s24le'))).toBe('PCM')
    expect(codecName(sound('something_new'))).toBe('SOMETHING_NEW')
  })

  it('calls lossless only what is', () => {
    const profile = 'DTS-HD MA'
    const whole = [sound('flac'), sound('pcm_s16le'), sound('dts', { 'codec-profile': profile })]
    expect(whole.map(isLossless)).toEqual([true, true, true])
    // Atmos comes in both ways: whole in TrueHD, compressed in the Dolby Digital Plus of streams.
    const stream = sound('eac3', { 'codec-profile': 'Dolby Digital Plus + Dolby Atmos' })
    expect([sound('aac'), sound('dts'), stream].map(isLossless)).toEqual([false, false, false])
  })

  it('reads how fine the colours are from every way mpv writes it', () => {
    const bits = (video: object) => colourBits(video)
    expect(bits({ pixelformat: 'd3d11', 'hw-pixelformat': 'p010' })).toBe(10)
    expect(bits({ pixelformat: 'yuv420p10' })).toBe(10)
    expect(bits({ pixelformat: 'yuv444p12le' })).toBe(12)
    expect(bits({ pixelformat: 'yuv420p' })).toBe(8)
    expect(bits({ pixelformat: 'd3d11', 'hw-pixelformat': 'nv12' })).toBe(8)
    expect(colourBits(null)).toBeNull()
  })

  it('tells of more than two channels, and of bits in the usual way', () => {
    expect(soundName(sound('flac', { 'demux-channel-count': 6 }))).toBe('FLAC 5.1')
    expect(soundName(sound('aac', { 'demux-channel-count': 2 }))).toBe('AAC')
    expect(bitRateName(8_420_000)).toBe('8.4 Mbps')
    expect(bitRateName(192_300)).toBe('192 kbps')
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

describe('what a track is there for', () => {
  const titled = (title: string, more = {}) => ({ id: 1, type: 'sub' as const, title, ...more })

  it('is read from its title and its flags', () => {
    expect(purposeOf(titled('Signs & Songs'))).toBe('signs')
    expect(purposeOf(titled('English [SDH]'))).toBe('hearing')
    expect(purposeOf(titled("Director's Commentary"))).toBe('commentary')
    expect(purposeOf(titled('', { forced: true }))).toBe('signs')
    expect(purposeOf(titled('', { 'hearing-impaired': true }))).toBe('hearing')
  })

  it('is not guessed from half a word, nor from signs that come with the dialogue', () => {
    for (const title of ['Signs and dialogue', 'Full Subtitles', 'Songkran Special', 'Access']) {
      expect(purposeOf(titled(title)), title).toBeNull()
    }
    expect(isMachineMade(titled('Thai'))).toBe(false)
    expect(isMachineMade(titled('Ai แปล'))).toBe(true)
  })

  it('shows the flag that the file names, else the likeliest one', () => {
    const codes = ['jpn', 'tha', 'eng', 'chi', 'pt-BR', 'zh-Hant', 'und', undefined, '???']
    const regions = ['JP', 'TH', 'US', 'CN', 'BR', 'TW', null, null, null]
    expect(codes.map(regionOf)).toEqual(regions)
  })
})
