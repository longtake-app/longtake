/**
 * Writes what the community repository of winget wants to know of a release:
 * `node development/writeWinget.mjs <installer> <date> <folder>`. What comes out goes to
 * microsoft/winget-pkgs, under `manifests/l/Longtake/Longtake/<version>`.
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const PROJECT = join(import.meta.dirname, '..')
const MAIN_LANGUAGE = 'en-US'
const read = (file) => JSON.parse(readFileSync(join(PROJECT, file), 'utf8'))
const { identifier, schema, lowestWindows, moniker, tags, texts } = read('config/winget.json')
const { repository, address } = read('website/site.json')
const { quietArguments } = read('config/program-update.json')
const { bundle, productName } = read('src-tauri/tauri.conf.json')

const [, , installer, date, folder] = process.argv
if (!folder) throw new Error('which installer, from which day, and where to?')
const name = basename(installer)
const version = /_(\d+\.\d+\.\d+)_x64-setup\.exe$/.exec(name)?.[1]
if (!version) throw new Error(`${name} is no installer of a release`)
const checksum = createHash('sha256').update(readFileSync(installer)).digest('hex').toUpperCase()

/** Everything is a text for YAML between two quotes, as it is for JSON. */
const line = ([key, value]) =>
  Array.isArray(value)
    ? `${key}:\n${value.map((each) => `- ${each}`).join('\n')}`
    : `${key}: ${value}`.replace(': \n', ':\n')
const quoted = (text) => JSON.stringify(text)

function write(ending, kind, facts) {
  const link = `https://aka.ms/winget-manifest.${kind}.${schema}.schema.json`
  const all = [
    ['PackageIdentifier', identifier],
    ['PackageVersion', version],
    ...facts,
    ['ManifestType', kind],
    ['ManifestVersion', schema],
  ]
  const text = `# yaml-language-server: $schema=${link}\n\n${all.map(line).join('\n')}\n`
  writeFileSync(join(folder, `${identifier}${ending}.yaml`), text)
}

mkdirSync(folder, { recursive: true })
write('', 'version', [['DefaultLocale', MAIN_LANGUAGE]])
write('.installer', 'installer', [
  ['Platform', ['Windows.Desktop']],
  ['MinimumOSVersion', lowestWindows],
  ['InstallerType', 'nullsoft'],
  ['Scope', 'user'],
  ['InstallerSwitches', `\n  Upgrade: ${quietArguments.at(-1)}`],
  ['UpgradeBehavior', 'install'],
  ['ProductCode', productName],
  ['ReleaseDate', date],
  [
    'Installers',
    [
      [
        'Architecture: x64',
        `InstallerUrl: ${repository}/releases/download/v${version}/${name}`,
        `InstallerSha256: ${checksum}`,
      ].join('\n  '),
    ],
  ],
])
for (const [language, { short, long, notes }] of Object.entries(texts)) {
  const isMain = language === MAIN_LANGUAGE
  write(`.locale.${language}`, isMain ? 'defaultLocale' : 'locale', [
    ['PackageLocale', language],
    ['Publisher', bundle.publisher],
    ['PublisherUrl', address],
    ['PublisherSupportUrl', `${repository}/issues`],
    ['PrivacyUrl', `${address}/privacy/`],
    ['PackageName', productName],
    ['PackageUrl', address],
    ['License', bundle.license],
    ['LicenseUrl', `${repository}/blob/main/LICENSE`],
    ['Copyright', bundle.copyright],
    ['ShortDescription', quoted(short)],
    ['Description', quoted(long)],
    ...(isMain ? [['Moniker', moniker]] : []),
    ['Tags', tags],
    ['ReleaseNotesUrl', `${repository}/releases/tag/v${version}`],
    ['InstallationNotes', quoted(notes)],
  ])
}
console.log(`${identifier} ${version} in ${folder}`)
