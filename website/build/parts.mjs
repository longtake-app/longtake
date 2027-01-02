/** The parts of the program that the website has as well, built by Vite. */
import { execFileSync } from 'node:child_process'
import { renameSync } from 'node:fs'
import { join } from 'node:path'

import { OUTPUT, PROJECT } from './files.mjs'

const VITE = join(PROJECT, 'node_modules/vite/bin/vite.js')

export function buildPart(mode, folder) {
  const places = [`--base=/${folder}/`, `--outDir=website/output/${folder}`, '--logLevel=error']
  execFileSync(process.execPath, [VITE, 'build', `--mode=${mode}`, ...places], {
    cwd: PROJECT,
    stdio: ['ignore', 'ignore', 'inherit'],
  })
}

/** What the code in the program opens on a phone. The address stands in `config/phone.json`. */
export function buildRemote() {
  buildPart('remote', 'remote')
  renameSync(join(OUTPUT, 'remote/phone.html'), join(OUTPUT, 'remote/index.html'))
}
