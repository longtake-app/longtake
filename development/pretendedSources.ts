import catalogue from '../config/catalogue.json'
import type { Candidate } from '../src/extensions/extensionSources'
import type { Extension, ExtensionManifest } from '../src/extensions/extensionTypes'

type Values = Record<string, unknown>

const UPDATED = 'example.film-glow'
const PROJECT_FILES = ['scripts/seek-back.lua', 'scripts/night-sound.lua', 'shaders/Paper.glsl']
const WAIT_MILLISECONDS = 500

/** The store lies on the same website as the demonstration, and is asked where that stands. */
const STORE = 'https://longtake.phu-space.com'
const here = (address: string) => address.replace(STORE, '')
const inPlace = ({ icon, pictures }: (typeof catalogue)['entries'][number]) => ({
  icon: icon && here(icon),
  pictures: pictures.map(here),
})

const isListed = ({ identifier }: ExtensionManifest) =>
  catalogue.entries.some(({ manifest }) => manifest.identifier === identifier)

const wait = () => new Promise((resolve) => setTimeout(resolve, WAIT_MILLISECONDS))

const project: ExtensionManifest = {
  identifier: 'github.somebody.night-tools',
  version: 'v2.1',
  kind: 'script',
  name: { en: 'seek-back' },
  description: { en: 'Small helpers for late evenings.' },
  author: 'somebody',
  icon: 'file-code',
  website: 'https://github.com/somebody/night-tools',
  permissions: [],
  addresses: [],
  files: ['seek-back.lua'],
  overlay: null,
  commands: [],
}

/** Stands in for the network: the shipped list, one project and one update. */
export function pretendedSources() {
  const ready = new Map<string, ExtensionManifest>()

  async function offer(manifest: ExtensionManifest, choices: string[] = []): Promise<Candidate> {
    await wait()
    const source = `C:\\Waiting\\${manifest.identifier}`
    ready.set(source, manifest)
    return { source, manifest, choices }
  }

  function fetchProject({ address, file }: Values) {
    if (!String(address).includes('/')) {
      throw new Error('that is not the address of a project on GitHub')
    }
    const chosen = String(file ?? PROJECT_FILES[0])
    const name = chosen.replace(/^.*\/|\.\w+$/g, '')
    const kind = chosen.endsWith('.glsl') ? 'effect' : 'script'
    return offer({ ...project, kind, name: { en: name }, files: [chosen] }, PROJECT_FILES)
  }

  function install(extensions: Extension[], source: unknown): Extension[] {
    const manifest = ready.get(String(source))
    if (!manifest) return extensions
    const earlier = extensions.find((each) => each.identifier === manifest.identifier)
    const installed: Extension = {
      ...manifest,
      source: 'installed',
      isEnabled: earlier?.isEnabled ?? false,
      updatesItself: earlier?.updatesItself ?? false,
      folder: `C:\\Extensions\\${manifest.identifier}`,
      origin: { from: isListed(manifest) ? 'catalogue' : 'github' },
    }
    if (!earlier) return [...extensions, installed]
    return extensions.map((each) => (each === earlier ? installed : each))
  }

  const listed = catalogue.entries.map((entry) => ({
    ...entry,
    ...inPlace(entry),
    manifest: { ...project, website: null, ...entry.manifest } as unknown as ExtensionManifest,
  }))
  const answers: Record<string, (values: Values) => unknown> = {
    catalogue_read: () => ({ ...catalogue, entries: listed }),
    catalogue_renew: () => wait().then(() => ({ ...catalogue, entries: listed })),
    catalogue_fetch: ({ identifier }) =>
      offer(listed.find(({ manifest }) => manifest.identifier === identifier)!.manifest),
    github_fetch: fetchProject,
    extension_updates: () => wait().then(() => ({ versions: { [UPDATED]: 'v0.5' }, problems: {} })),
    extension_fetch_update: ({ identifier }) =>
      offer({
        ...project,
        identifier: String(identifier),
        kind: 'effect',
        name: { en: 'Film glow' },
      }),
  }
  return { answers, install }
}
