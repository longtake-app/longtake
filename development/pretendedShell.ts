import shippedSettings from '../config/settings.json'
import type { Shell } from '../src/bridge/shellTypes'
import type { Extension } from '../src/extensions/extensionTypes'
import type { HistoryEntry } from '../src/welcome/historyStore'
import { PretendedEngine } from './pretendedEngine'
import sampleFilm from './sampleFilm.json'
import { pretendedSources } from './pretendedSources'
import { sampleScene } from './sampleScene'

type Values = Record<string, unknown>

const ENGINE = 'C:\\Program Files\\mpv\\mpv.exe'
const NEWEST_ENGINE = '0.42.0'
const nothing = async () => undefined

const sampleHistory: HistoryEntry[] = [
  { name: 'Sample Camp - 04 The Lake in the Evening', share: 0.35 },
  { name: 'Night Train to the Sea (2024)', share: 0.71 },
  { name: 'The Lamp Maker - 11', share: 0.08 },
  { name: 'Two Days of Rain (2019)', share: 1 },
].map(({ name, share }, number) => ({
  identifier: String(number),
  film: `D:\\Films\\${name}.mkv`,
  title: `${name}.mkv`,
  position: share * sampleFilm.duration,
  duration: sampleFilm.duration,
  isWatched: share === 1,
  openedAt: 0,
}))

/**
 * Stands in for the program when the page is opened in a browser. `?playing` begins with a film,
 * `?missing` without mpv, `?language=th` in Thai.
 */
export function createPretendedShell(engine = new PretendedEngine()): Shell {
  const wishes = new URLSearchParams(window.location.search)
  let settings: Values = { ...shippedSettings, language: wishes.get('language') ?? 'automatic' }
  let history = wishes.has('empty') ? [] : sampleHistory
  let extensions = sampleFilm.extensions.map((extension) => ({
    origin: null,
    updatesItself: false,
    ...extension,
    files: ['index.html'],
    addresses: [],
    overlay: null,
    commands: [],
    website: null,
    folder: `C:\\Extensions\\${extension.identifier}`,
  })) as unknown as Extension[]

  const sources = pretendedSources()
  let engineVersion = '0.41.0'
  const answers: Record<string, (values: Values) => unknown> = {
    page_ready: () => wishes.has('playing') && engine.start(Number(wishes.get('playing') || 500)),
    play_files: () => engine.start(),
    play_again: () => engine.start(),
    stop_playing: () => engine.stop(),
    engine_command: ({ command }) => engine.answer(command as unknown[]),
    settings_read: () => settings,
    settings_change: ({ changes }) => (settings = { ...settings, ...(changes as Values) }),
    program_facts: () => ({
      version: '0.1.0',
      engine: wishes.has('missing') ? null : ENGINE,
      readsWebsites: true,
      personalConfiguration: 'C:\\Users\\Somebody\\AppData\\Roaming\\mpv',
      fileKinds: { video: ['mkv', 'mp4'], audio: ['flac'], subtitles: ['ass', 'srt'] },
    }),
    history_list: () => history,
    history_forget: ({ identifier }) =>
      (history = history.filter((each) => identifier && each.identifier !== identifier)),
    extensions_list: () => extensions,
    extension_set_enabled: ({ identifier, isEnabled }) =>
      (extensions = extensions.map((each) =>
        each.identifier === identifier ? { ...each, isEnabled: isEnabled as boolean } : each,
      )),
    extension_set_updates_itself: ({ identifier, updatesItself }) =>
      (extensions = extensions.map((each) =>
        each.identifier === identifier
          ? { ...each, updatesItself: updatesItself as boolean }
          : each,
      )),
    engine_update_look: () => ({
      installed: engineVersion,
      newest: NEWEST_ENGINE,
      isNewer: engineVersion !== NEWEST_ENGINE,
      canInstall: true,
    }),
    engine_update_install: () => void (engineVersion = NEWEST_ENGINE),
    extension_inspect: () => ({ ...extensions[0], identifier: 'example.new' }),
    ...sources.answers,
    extension_install: ({ source }) => (extensions = sources.install(extensions, source)),
    extension_remove: ({ identifier }) =>
      (extensions = extensions.filter((each) => each.identifier !== identifier)),
    media_controls_show: () => undefined,
    cast_find: () => sampleFilm.televisions,
    cast_begin: ({ wish }) => {
      const { position } = wish as { position: number }
      engine.listeners.get('cast-news')?.({ isPaused: false, isWaiting: false, position })
    },
    default_player_read: () => [{ ending: 'mkv', isOurs: wishes.has('default') }],
    fonts_list: () => sampleFilm.fonts,
    personal_shaders: ({ sets }) => sets,
  }

  function pictureAddress(path: string): string {
    const seconds = /seconds=([\d.]+)/.exec(path)?.[1]
    const entry = history.find((each) => path === `history/${each.identifier}`)
    return sampleScene(Number(seconds ?? entry?.position ?? 0) / sampleFilm.duration)
  }

  return {
    invoke: async <Answer>(command: string, values: Values = {}) =>
      answers[command]?.(values) as Answer,
    listen: async (event, listener) => {
      engine.listeners.set(event, listener as (payload: unknown) => void)
      return () => void engine.listeners.delete(event)
    },
    pictureAddress,
    panelAddress: (path) => `/extensions/${path.replace('longtake.', '')}`,
    chooseFiles: async () => [sampleFilm.file],
    window: {
      minimize: nothing,
      toggleMaximize: nothing,
      close: nothing,
      startDragging: nothing,
      setFullscreen: nothing,
      isFullscreen: async () => false,
      isMaximized: async () => false,
      setStaysOnTop: nothing,
      setTitle: nothing,
      onDrop: async () => () => undefined,
    },
  }
}
