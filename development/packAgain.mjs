/**
 * Packs the installer once more with a program that was signed after the build:
 * `node development/packAgain.mjs <folder of the signed program>`. Tauri writes into the program
 * while it packs, which would break the signature, so NSIS is asked here with the script that
 * Tauri left behind.
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, readFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'

const PROJECT = join(import.meta.dirname, '..')
const RELEASE = join(PROJECT, 'src-tauri/target/release')
const SCRIPT_FOLDER = join(RELEASE, 'nsis/x64')
const PACKER = join(process.env.LOCALAPPDATA, 'tauri/NSIS/makensis.exe')

const [, , signedFolder] = process.argv
if (!signedFolder) throw new Error('where is the signed program?')
const { version, productName, mainBinaryName } = JSON.parse(
  readFileSync(join(PROJECT, 'src-tauri/tauri.conf.json'), 'utf8'),
)
const script = readFileSync(join(SCRIPT_FOLDER, 'installer.nsi'), 'utf8')
if (!script.includes(`!define VERSION "${version}"`)) {
  throw new Error(`the script in ${SCRIPT_FOLDER} is not of ${version}: build it first`)
}
const program = `${mainBinaryName}.exe`
copyFileSync(join(signedFolder, program), join(RELEASE, program))
execFileSync(PACKER, ['-V2', '-INPUTCHARSET', 'UTF8', 'installer.nsi'], {
  cwd: SCRIPT_FOLDER,
  stdio: 'inherit',
})
const installer = `${productName}_${version}_x64-setup.exe`
renameSync(join(SCRIPT_FOLDER, 'nsis-output.exe'), join(RELEASE, 'bundle/nsis', installer))
console.log(`${installer} holds the signed program`)
