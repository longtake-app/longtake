/** The store of extensions: built in the project beside this one, and laid into the website. */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { OUTPUT, PROJECT, read, readData, site } from './files.mjs'

const STORE = join(PROJECT, site.store.project)
const BUILT = join(STORE, 'output')
/** What the program and the visitors fetch. */
const PUBLISHED = ['catalogue.json', 'packages', 'pictures']

export const readCatalogue = () => readData(`${site.store.project}/output/catalogue.json`)

/** The store checks against its own rules, so those have to name what the program knows. */
function compareRules() {
  const rules = readData(`${site.store.project}/rules.json`)
  const [icons] = /extensionIcons: Record[^}]+/.exec(read('src/extensions/extensionIcons.ts'))
  const [permissions] = /type Permission =[^\n]*\n( {2}\|.*\n)+/.exec(
    read('src/extensions/extensionTypes.ts'),
  )
  const known = {
    icons: [...icons.matchAll(/^ {2}'?([a-z-]+)'?: \w+,$/gm)],
    permissions: [...permissions.matchAll(/'(\w+)'/g)],
  }
  const told = { icons: rules.icons, permissions: Object.keys(rules.permissions) }
  for (const [what, names] of Object.entries(known)) {
    const ours = names.map(([, name]) => name).sort()
    if (ours.join() !== told[what].toSorted().join()) {
      throw new Error(`rules.json of the store and the program know other ${what}`)
    }
  }
}

export function buildStore() {
  if (!existsSync(STORE)) throw new Error(`the store of extensions is not at ${STORE}`)
  compareRules()
  execFileSync(process.execPath, ['tools/build.mjs'], { cwd: STORE, stdio: 'inherit' })
}

export function copyStore() {
  for (const name of PUBLISHED.filter((each) => existsSync(join(BUILT, each)))) {
    cpSync(join(BUILT, name), join(OUTPUT, 'store', name), { recursive: true })
  }
  // The demonstration opens the panels it installs. It shortens the names of our own.
  for (const identifier of readdirSync(join(BUILT, 'files'))) {
    const place = join(OUTPUT, 'try/extensions', identifier.replace(/^longtake\./, ''))
    cpSync(join(BUILT, 'files', identifier), place, { recursive: true })
  }
}
