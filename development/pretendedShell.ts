import presetConfiguration from '../config/picture-presets.json'
import shippedSettings from '../config/settings.json'
import { version } from '../package.json'
import bookmarks from '../extensions/bookmarks/extension.json'
import clock from '../extensions/on-screen-clock/extension.json'
import sleepTimer from '../extensions/sleep-timer/extension.json'
import type { Shell } from '../src/bridge/shellTypes'
import type { Extension } from '../src/extensions/extensionTypes'
import { folderOf } from '../src/text/fileNames'
import { liesIn } from '../src/text/folders'
import type { HistoryEntry } from '../src/welcome/historyStore'
import { PretendedEngine } from './pretendedEngine'
import sampleFilm from './sampleFilm.json'
import { sampleFilms } from './sampleFilms'
import { pretendedCast } from './pretendedCast'
import { pretendedPhones } from './pretendedPhones'
import { pretendedDownload, soon } from './pretendedNetwork'
import { pretendedSources } from './pretendedSources'
import { coverAddress, SampleFootage, stillAddress } from './sampleFootage'

type Values = Record<string, unknown>

const ENGINE = 'C:\\Program Files\\mpv\\mpv.exe'
const NEWEST_ENGINE = '0.42.0'
/** On the website they lie beside the page, because `/extensions/` is a page of its own there. */
const EXTENSIONS = import.meta.env.DEV ? '/extensions' : './extensions'
const STEADY_SECONDS = 86400
const PROGRAM_UPDATE = { installed: version, newest: '1.0.0', isNewer: true }
const nothing = async () => undefined
const presetFiles = presetConfiguration.presets.flatMap(({ files }) => files)

const sampleHistory: HistoryEntry[] = sampleFilm.history.map(({ film: identifier, share }) => {
  const { title, file, duration } = sampleFilms.find((film) => film.identifier === identifier)!
  return {
    identifier,
    film: file,
    title: `${title}.mkv`,
    position: share * duration,
    duration,
    isWatched: share === 1,
    openedAt: 0,
  }
})

/**
 * Stands in for the program when the page is opened in a browser. `?playing` begins with a film,
 * `?missing` without mpv, `?empty&first` as on the first day, `?language=th` in Thai,
 * `?store` as the edition of the Microsoft Store, `?steady` with controls that stay.
 */
export function createPretendedShell(engine = new PretendedEngine(new SampleFootage())): Shell {
  const wishes = new URLSearchParams(window.location.search)
  let settings: Values = {
    ...shippedSettings,
    isSetUp: !wishes.has('first'),
    language: wishes.get('language') ?? 'automatic',
    ...(wishes.has('steady') && { hideControlsSeconds: STEADY_SECONDS }),
  }
  const isUnrecorded = (film: string) =>
    (settings.unrecordedFolders as string[]).some((folder) => liesIn(film, folder))
  let history = wishes.has('empty') ? [] : sampleHistory
  let extensions = sampleFilm.extensions.map((extension) => ({
    origin: null,
    updatesItself: false,
    files: ['index.html'],
    addresses: [],
    overlay: null,
    commands: [],
    website: null,
    ...[bookmarks, sleepTimer, clock].find((each) => each.identifier === extension.identifier),
    ...extension,
    folder: `C:\\Extensions\\${extension.identifier}`,
  })) as unknown as Extension[]
  const contents = new Map<unknown, unknown>()

  const sources = pretendedSources()
  let hasEngine = !wishes.has('missing')
  let engineVersion = '0.41.0'
  const answers: Record<string, (values: Values) => unknown> = {
    page_ready: () =>
      wishes.has('playing') && engine.start(Number(wishes.get('playing')) || undefined),
    play_files: ({ files }) => {
      const [file] = files as string[]
      const held = history.find(({ film }) => film === file)
      engine.start(held && !held.isWatched ? held.position : undefined, file)
    },
    play_again: () => engine.start(),
    stop_playing: () => engine.stop(),
    engine_command: ({ command }) => engine.answer(command as unknown[]),
    settings_read: () => settings,
    settings_change: ({ changes }) => (settings = { ...settings, ...(changes as Values) }),
    program_facts: () => ({
      version,
      renewsItself: !wishes.has('store'),
      isFromStore: wishes.has('store'),
      engine: hasEngine ? ENGINE : null,
      readsWebsites: true,
      panelShader: null,
      personalConfiguration: 'C:\\Users\\Somebody\\AppData\\Roaming\\mpv',
      fileKinds: { video: ['mkv', 'mp4'], audio: ['flac'], subtitles: ['ass', 'srt'] },
    }),
    history_list: () => history.filter(({ film }) => !isUnrecorded(film)),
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
    report_versions: () => ({ program: version, engine: engineVersion, windows: '26100.1' }),
    engine_add: () => soon(() => void (hasEngine = true)),
    engine_update_install: () => soon(() => void (engineVersion = NEWEST_ENGINE)),
    program_update_look: () => soon(() => PROGRAM_UPDATE),
    program_update_fetch: () => pretendedDownload(engine),
    extension_inspect: () => ({ ...extensions[0], identifier: 'example.new' }),
    ...sources.answers,
    extension_install: ({ source }) => (extensions = sources.install(extensions, source)),
    extension_remove: ({ identifier }) =>
      (extensions = extensions.filter((each) => each.identifier !== identifier)),
    extension_storage_read: ({ identifier }) => contents.get(identifier) ?? {},
    extension_storage_write: ({ identifier, content }) => void contents.set(identifier, content),
    website_open: ({ address }) => void window.open(String(address), '_blank', 'noopener'),
    program_update_restart: () => window.location.reload(),
    media_controls_show: () => undefined,
    taskbar_progress_show: () => undefined,
    cast_find: () => sampleFilm.televisions,
    ...pretendedCast(engine),
    ...pretendedPhones(engine),
    default_player_read: () => [{ ending: 'mkv', isOurs: wishes.has('default') }],
    fonts_list: () => sampleFilm.fonts,
    personal_shaders: ({ sets }) =>
      (sets as string[][]).map((files) =>
        files.every((file) => presetFiles.includes(file)) ? files : null,
      ),
  }

  function pictureAddress(path: string): string {
    const seconds = /seconds=([\d.]+)/.exec(path)?.[1]
    if (seconds) return stillAddress(engine.film.identifier, Number(seconds))
    return coverAddress(path.replace('history/', ''))
  }

  return {
    invoke: async <Answer>(command: string, values: Values = {}) =>
      answers[command]?.(values) as Answer,
    listen: async (event, listener) => {
      engine.listeners.set(event, listener as (payload: unknown) => void)
      return () => void engine.listeners.delete(event)
    },
    pictureAddress,
    panelAddress: (path) => `${EXTENSIONS}/${path.replace('longtake.', '')}`,
    chooseFiles: async ({ folder }) => [folder ? folderOf(sampleFilm.file) : sampleFilm.file],
    window: {
      minimize: nothing,
      toggleMaximize: nothing,
      close: nothing,
      startDragging: nothing,
      setFullscreen: async (isFull) => {
        // A browser may refuse it, and then the page stays as large as it is.
        if (isFull) await document.documentElement.requestFullscreen().catch(nothing)
        else if (document.fullscreenElement) await document.exitFullscreen()
      },
      isFullscreen: async () => document.fullscreenElement !== null,
      isMaximized: async () => false,
      setStaysOnTop: nothing,
      setTitle: nothing,
      onDrop: async () => () => undefined,
    },
  }
}
