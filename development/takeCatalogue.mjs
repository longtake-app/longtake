/**
 * Takes the list of the store into the program, for days without a network: `npm run store:take`.
 * The project `longtake-app/extensions` lies beside this one and was built with `npm run build`.
 */
import { copyFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

import site from '../website/site.json' with { type: 'json' }

const PROJECT = join(import.meta.dirname, '..')
const list = join(PROJECT, site.store.project, 'output/catalogue.json')
if (!existsSync(list)) throw new Error(`${list} is not there: run "npm run build" in that project`)
copyFileSync(list, join(PROJECT, 'config/catalogue.json'))
console.log('config/catalogue.json is the list of the store')
