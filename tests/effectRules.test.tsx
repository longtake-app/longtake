import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { PretendedEngine } from '../development/pretendedEngine'
import { shell } from '../src/bridge/shell'
import { fits, WITHOUT_LIMITS, type EffectRule } from '../src/effects/effectRules'
import { useEffectRules } from '../src/effects/useEffectRules'
import { engineStore, markStopped } from '../src/engine/engineStore'
import { extensionStore, readExtensions } from '../src/extensions/extensionStore'
import { animeStore, currentPreset } from '../src/panels/animePresets'
import { PicturePanel } from '../src/panels/PicturePanel'
import { changeSettings, readSettings, settingsStore } from '../src/settings/settingsStore'
import { pretend } from './support/pretend'

const GLOW = 'example.film-glow'
const rule = (changes: Partial<EffectRule>): EffectRule => ({ ...WITHOUT_LIMITS, ...changes })
const anime = rule({ isForFolders: true, folders: ['G:\\Anime', 'I:/Download/Anime/'] })

const isGlow = ({ identifier }: { identifier: string }) => identifier === GLOW

describe('a rule', () => {
  const full = { h: 1080, gamma: 'bt.1886' }

  it('is for the films below its folders, however the way is written', () => {
    expect(fits(anime, 'g:\\anime\\Show\\01.mkv', full)).toBe(true)
    expect(fits(anime, 'I:\\Download\\Anime\\01.mkv', full)).toBe(true)
    expect(fits(anime, 'G:\\Anime films\\01.mkv', full)).toBe(false)
    expect(fits(anime, 'D:\\Films\\Film.mkv', full)).toBe(false)
    expect(fits(rule({ isForFolders: true }), 'G:\\Anime\\01.mkv', full)).toBe(false)
  })

  it('leaves out what is large already, and HDR', () => {
    expect(fits(rule({ highestLines: 1440 }), 'a.mkv', full)).toBe(true)
    expect(fits(rule({ highestLines: 1440 }), 'a.mkv', { h: 2160 })).toBe(false)
    expect(fits(rule({ skipsHdr: true }), 'a.mkv', { h: 1080, gamma: 'pq' })).toBe(false)
    expect(fits(WITHOUT_LIMITS, 'a.mkv', { h: 2160, gamma: 'pq' })).toBe(true)
  })
})

describe('with every film', () => {
  let engine: PretendedEngine
  const Rules = () => {
    useEffectRules()
    return null
  }
  const shaders = () => engineStore.read().shaders
  const preset = () => currentPreset(animeStore.read().presets, shaders())

  beforeEach(async () => {
    engine = (await pretend()).engine
    await readSettings()
    await changeSettings({ language: 'en', effectRules: {}, animePreset: null })
    await readExtensions()
    // mpv keeps a list of shaders, and the pretended one is given that here.
    const ask = shell().invoke
    vi.spyOn(shell(), 'invoke').mockImplementation(async (command, values) => {
      const [name, list, way, file] = (values?.command ?? []) as string[]
      if (command === 'engine_command' && name === 'change-list' && list === 'glsl-shaders') {
        const held = shaders().filter((each) => each !== file)
        engineStore.change({ shaders: way === 'append' ? [...held, file!] : held })
        return null as never
      }
      return ask(command, values)
    })
  })

  afterEach(() => {
    act(() => {
      engine.stop()
      markStopped()
    })
    cleanup()
    vi.restoreAllMocks()
  })

  it('an effect is switched on and off by its rule', async () => {
    const { folder } = extensionStore.read().extensions.find(isGlow)!
    render(<Rules />)
    act(() => engine.start())
    await act(() => changeSettings({ effectRules: { [GLOW]: rule({ highestLines: 1440 }) } }))
    await waitFor(() => expect(shaders().some((each) => each.startsWith(folder))).toBe(true))
    await act(() => changeSettings({ effectRules: { [GLOW]: anime } }))
    await waitFor(() => expect(shaders()).toEqual([]))
  })

  it('the sharpness for anime comes by itself where it is meant to', async () => {
    render(<Rules />)
    act(() => engine.start())
    await act(() => changeSettings({ animePreset: 'soft' }))
    await waitFor(() => expect(preset()).toBe('soft'))
    await act(() => changeSettings({ effectRules: { anime } }))
    await waitFor(() => expect(preset()).toBeNull())
  })

  it('can be told to do so in the panel, with limits that make sense', async () => {
    render(<PicturePanel />)
    act(() => engine.start())
    fireEvent.click(await screen.findByRole('switch', { name: 'Apply automatically' }))
    await waitFor(() => expect(settingsStore.read().animePreset).toBe('sharp'))
    const expected = rule({ highestLines: 1440, skipsHdr: true })
    expect(settingsStore.read().effectRules.anime).toEqual(expected)
    fireEvent.click(await screen.findByRole('radio', { name: 'Selected folders' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Add the folder of this video' }))
    await waitFor(() => expect(settingsStore.read().effectRules.anime!.folders).toHaveLength(1))
  })
})
