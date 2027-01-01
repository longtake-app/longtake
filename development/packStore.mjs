/**
 * Packs the built program as an MSIX for the Microsoft Store: `node development/packStore.mjs`
 * after `npx tauri build --no-bundle`. The Store signs it, so nothing is signed here. Needs the
 * Windows SDK and ffmpeg.
 */
import { execFileSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'

const PROJECT = join(import.meta.dirname, '..')
const RELEASE = join(PROJECT, 'src-tauri/target/release')
const TARGET = join(PROJECT, 'src-tauri/target/store')
const CONTENT = join(TARGET, 'content')
const KITS = join(process.env['ProgramFiles(x86)'], 'Windows Kits/10/bin')
const SDK_VERSION = /^10\.0\.\d+\.0$/
/** A language that is named in the package has to be one that Windows knows by this name. */
const ENGLISH = 'en'

const readText = (file) => readFileSync(join(PROJECT, file), 'utf8')
const read = (file) => JSON.parse(readText(file))
/** Who it is for the Store is known to the owner only. Without that it is a package for trials. */
const OWN_IDENTITY = 'publishing/store-identity.json'
const isForStore = existsSync(join(PROJECT, OWN_IDENTITY))
const store = { ...read('config/store.json'), ...(isForStore && read(OWN_IDENTITY)) }
const program = read('src-tauri/tauri.conf.json')
const { files } = read('config/application.json')
const languages = Object.keys(read('config/languages.json'))

const rows = (list, room, write) => list.map((each) => ' '.repeat(room) + write(each)).join('\n')
const values = {
  ...store,
  version: `${program.version.split('-')[0]}.0`,
  description: program.bundle.shortDescription,
  // The first one is what somebody sees whose language is not among them.
  languages: rows(
    [ENGLISH, ...languages.filter((code) => code !== ENGLISH)],
    4,
    (code) => `<Resource Language="${code}" />`,
  ),
  fileKinds: rows(
    [...files.video, ...files.audio],
    14,
    (ending) => `<uap:FileType>.${ending}</uap:FileType>`,
  ),
}

function newestKit() {
  const versions = readdirSync(KITS).filter((name) => SDK_VERSION.test(name))
  const inOrder = versions.toSorted((one, other) =>
    one.localeCompare(other, ENGLISH, { numeric: true }),
  )
  return join(KITS, inOrder.at(-1), 'x64')
}

rmSync(TARGET, { recursive: true, force: true })
mkdirSync(join(CONTENT, 'signs'), { recursive: true })
cpSync(join(RELEASE, 'longtake.exe'), join(CONTENT, 'longtake.exe'))
for (const folder of ['extensions', 'shaders']) {
  cpSync(join(PROJECT, folder), join(CONTENT, folder), { recursive: true })
}
for (const [name, size] of Object.entries(store.signs)) {
  const icon = join(PROJECT, 'src-tauri/icons/icon.png')
  const options = ['-v', 'error', '-y', '-i', icon, '-vf', `scale=${size}:${size}:flags=lanczos`]
  execFileSync('ffmpeg', [...options, join(CONTENT, 'signs', name)])
}
const manifest = readText('src-tauri/store/AppxManifest.xml').replace(
  /\{\{(\w+)\}\}/g,
  (_whole, name) => {
    if (!(name in values)) throw new Error(`nobody knows {{${name}}}`)
    return values[name]
  },
)
writeFileSync(join(CONTENT, 'AppxManifest.xml'), manifest)
// Read by the trials in the sandbox.
writeFileSync(join(TARGET, 'store.json'), JSON.stringify(store))

const kit = newestKit()
const index = join(TARGET, 'priconfig.xml')
const quiet = { stdio: ['ignore', 'pipe', 'inherit'] }
// The index leads Windows to the sign of the right size, in one file, as a single package needs it.
execFileSync(join(kit, 'makepri.exe'), ['createconfig', '/cf', index, '/dq', ENGLISH, '/o'], quiet)
const inParts = /<packaging>[\s\S]*<\/packaging>/
writeFileSync(index, readFileSync(index, 'utf8').replace(inParts, ''))
execFileSync(
  join(kit, 'makepri.exe'),
  ['new', '/pr', CONTENT, '/cf', index, '/of', join(CONTENT, 'resources.pri'), '/o'],
  quiet,
)
const pack = join(TARGET, `Longtake_${program.version}_x64.msix`)
execFileSync(join(kit, 'makeappx.exe'), ['pack', '/d', CONTENT, '/p', pack, '/o'], quiet)
console.log(`${pack}, for ${isForStore ? 'the Store' : 'trials only'}`)
