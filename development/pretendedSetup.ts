import configuration from '../config/setup.json'
import { version } from '../package.json'
import type { Shell } from '../src/bridge/shellTypes'
import type { Failure, Outcome, Progress, SetupFacts, Wishes } from '../src/setup/setupTypes'

const nothing = async () => undefined
const later = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))
const versions: Record<string, string> = { older: '0.2.0', same: version, newer: '9.0.0' }
const ENGINE_BYTES = 39513897
const PICTURE_MILLISECONDS = 50

/**
 * The installer without anything being installed: `/setup.html?standing=older`, or `same`, `newer`,
 * `uninstall`; `&engine` when mpv is there, `&byhand` without winget, and `&fails=running`.
 */
export function createPretendedSetup(): Shell {
  const wanted = new URLSearchParams(location.search)
  const standing = wanted.get('standing') ?? 'fresh'
  const facts: SetupFacts = {
    isUninstalling: standing === 'uninstall',
    standing: (standing === 'uninstall' ? 'same' : standing) as SetupFacts['standing'],
    version,
    installedVersion: versions[standing] ?? null,
    folder: 'C:\\Users\\Somebody\\AppData\\Local\\Longtake',
    language: wanted.get('language') ?? 'automatic',
    hasEngine: wanted.has('engine'),
    canAddEngine: !wanted.has('byhand'),
  }
  let tell: (progress: Progress) => void = () => undefined
  let isCancelled = false
  let isKept = false
  let countOfOurs = 0

  async function walk(step: Progress['step'], milliseconds: number, whole = 0) {
    for (let passed = 0; passed <= milliseconds; passed += PICTURE_MILLISECONDS) {
      if (isCancelled) return
      const share = passed / milliseconds
      tell({ step, share, fetched: share * whole, whole })
      await later(PICTURE_MILLISECONDS)
    }
  }

  async function begin({ wantsEngine, closesRunning }: Wishes): Promise<Outcome> {
    isCancelled = false
    isKept = false
    const kind = wanted.get('fails') as Failure['kind'] | null
    if (kind && !closesRunning) {
      await later(300)
      throw { kind } satisfies Failure
    }
    await walk('preparing', 200)
    await walk('copying', 900)
    if (wantsEngine) await walk('engineFetching', 3000, ENGINE_BYTES)
    if (wantsEngine) await walk('engineAdding', 1200)
    tell({ step: 'finishing', share: 1, fetched: 0, whole: 0 })
    while (!isCancelled && !isKept) await later(PICTURE_MILLISECONDS)
    if (isCancelled) await later(400)
    return isCancelled ? 'cancelled' : 'done'
  }

  function readKinds() {
    countOfOurs += 1
    const kinds = configuration.shownKinds
    return kinds.map((ending, place) => ({ ending, isOurs: place < countOfOurs - 1 }))
  }

  const answers: Record<string, (values: Record<string, unknown>) => unknown> = {
    setup_facts: () => facts,
    setup_begin: ({ wishes }) => begin(wishes as Wishes),
    setup_cancel: () => (isCancelled = true),
    setup_keep: () => (isKept = true),
    setup_folder: ({ chosen }) => `${chosen}\\Longtake`,
    default_player_read: readKinds,
  }

  return {
    invoke: async <Answer>(command: string, values: Record<string, unknown> = {}) =>
      (await answers[command]?.(values)) as Answer,
    listen: async (_event, listener) => {
      tell = listener as unknown as typeof tell
      return () => undefined
    },
    pictureAddress: (path) => path,
    panelAddress: (path) => path,
    chooseFiles: async ({ folder }) => [folder ? 'D:\\Programs' : 'D:\\mpv\\mpv.exe'],
    window: {
      minimize: nothing,
      toggleMaximize: nothing,
      isMaximized: async () => false,
      close: nothing,
      startDragging: nothing,
      setFullscreen: nothing,
      isFullscreen: async () => false,
      setStaysOnTop: nothing,
      setTitle: nothing,
      onDrop: async () => () => undefined,
    },
  }
}
