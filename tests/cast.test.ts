import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { PretendedEngine } from '../development/pretendedEngine'
import { shell } from '../src/bridge/shell'
import { castChoices, originalKind } from '../src/cast/castPlan'
import { beginCast, castStore, findTelevisions, followCast, stopCast } from '../src/cast/castStore'
import { engineStore, markStopped } from '../src/engine/engineStore'
import type { Track } from '../src/engine/engineTypes'
import { playback } from '../src/engine/playback'
import { pretend } from './support/pretend'

const video = (codec: string): Track => ({ id: 1, type: 'video', codec, selected: true })
const sound = (codec: string, more = {}): Track => ({ id: 1, type: 'audio', codec, ...more })
const film = (file: string, tracks: Track[]) => ({ file, tracks, video: null })

describe('what a television gets', () => {
  const aac = sound('aac', { selected: true })

  it('is the file itself when it can play it', () => {
    expect(originalKind(film('D:\\a.mp4', [video('h264'), aac]))).toBe('video/mp4')
    expect(originalKind(film('D:\\a.mp4', [video('h264')]))).toBe('video/mp4')
  })

  it('is converted when anything of it would be missing there', () => {
    const subtitles: Track = { id: 1, type: 'sub', codec: 'ass', selected: true }
    const second = { ...aac, id: 2 }
    const cases = [
      film('D:\\a.mkv', [video('h264'), aac]),
      film('D:\\a.mp4', [video('hevc'), aac]),
      film('D:\\a.mp4', [video('h264'), sound('flac', { selected: true })]),
      film('D:\\a.mp4', [video('h264'), aac, subtitles]),
      film('D:\\a.mp4', [video('h264'), sound('aac'), second]),
      film('https://example.com/a.mp4', [video('h264'), aac]),
    ]
    for (const each of cases) expect(originalKind(each)).toBeNull()
  })

  it('has the tracks and the look that were chosen here', () => {
    const own: Track = { id: 3, type: 'sub', selected: true, 'external-filename': 'D:\\a.srt' }
    const choices = castChoices(film('D:\\a.mkv', [video('hevc'), aac, own]), {
      'sub-font': 'Sarabun',
      'sub-bold': true,
    })
    expect(choices).toEqual({
      sound: 1,
      subtitles: 3,
      subtitleFile: 'D:\\a.srt',
      isHdr: false,
      style: ['--sub-font=Sarabun', '--sub-bold=yes'],
    })
  })
})

describe('casting', () => {
  let engine: PretendedEngine
  let asked: [string, unknown][]
  const news = (name: string, content: unknown) => engine.listeners.get(name)!(content)
  const television = () => castStore.read().televisions[0]!

  beforeEach(async () => {
    markStopped()
    const made = await pretend()
    engine = made.engine
    asked = []
    const { invoke } = made.shell
    vi.spyOn(shell(), 'invoke').mockImplementation((name, values) => {
      asked.push([name, values])
      return invoke(name, values)
    })
    await followCast()
    engine.start(500)
    await findTelevisions()
    await beginCast(television())
  })

  afterEach(async () => {
    await stopCast()
    engine.stop()
  })

  it('makes the usual controls steer the television, and leaves mpv paused', async () => {
    expect(engineStore.read().isPaused).toBe(false)
    asked.length = 0
    await playback.togglePlaying()
    await playback.seekBy(10)
    await playback.seekToShare(0.5)
    expect(asked.map(([name]) => name)).toEqual(['cast_pause', 'cast_seek', 'cast_seek'])
    expect(asked[1]![1]).toEqual({ seconds: 510 })
  })

  it('goes on here where the television stood', async () => {
    news('cast-news', { isPaused: false, isWaiting: false, position: 640 })
    asked.length = 0
    news('cast-ended', false)
    expect(castStore.read().television).toBeNull()
    expect(asked).toContainEqual(['engine_command', { command: ['seek', 640, 'absolute+exact'] }])
    asked.length = 0
    await playback.setPaused(false)
    expect(asked[0]![0]).toBe('engine_command')
  })

  it('goes on to the next film by itself', () => {
    asked.length = 0
    news('cast-ended', true)
    expect(asked).toContainEqual(['engine_command', { command: ['playlist-next'] }])
    expect(castStore.read().television).not.toBeNull()
  })

  it('says why it failed and gives the film back', () => {
    news('cast-failed', 'the television cannot play this film')
    expect(castStore.read()).toMatchObject({ television: null })
    expect(castStore.read().problem).toContain('cannot play')
  })
})
