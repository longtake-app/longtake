/**
 * Writes what installed copies read to learn of a new version: `update.json` beside the installer.
 * `node development/writeUpdate.mjs https://github.com/<owner>/<project>` after the build.
 */
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PROJECT = join(import.meta.dirname, '..')
const INSTALLERS = join(PROJECT, 'src-tauri/target/release/bundle/nsis')
const readData = (file) => JSON.parse(readFileSync(join(PROJECT, file), 'utf8'))

const [, , repository] = process.argv
const { version } = readData('src-tauri/tauri.conf.json')
if (!repository) throw new Error('which project is it published in?')
if (!readData('config/program-update.json').publicKey) {
  throw new Error('config/program-update.json has no public key: nobody could prove this version')
}
const installer = readdirSync(INSTALLERS).find((name) => name.endsWith(`_${version}_x64-setup.exe`))
if (!installer) throw new Error(`there is no installer of ${version}`)

const file = join(INSTALLERS, installer)
const signer = join(PROJECT, 'node_modules/@tauri-apps/cli/tauri.js')
// The key and its password come from the environment, so that no command line shows them.
execFileSync(process.execPath, [signer, 'signer', 'sign', file], {
  stdio: ['ignore', 'ignore', 'inherit'],
})
const signature = readFileSync(`${file}.sig`, 'utf8').trim()
const address = `${repository}/releases/download/v${version}/${installer}`
writeFileSync(join(INSTALLERS, 'update.json'), JSON.stringify({ version, address, signature }))
console.log(`${installer} is signed`)
