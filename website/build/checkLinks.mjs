/** Nobody is led out of their language, or to a page that is not there. */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, sep } from 'node:path'

import { OUTPUT, site } from './files.mjs'

/** What belongs to no language: files, and the demonstration, which is told its language. */
const SHARED = /^\/(style|script|type|pictures|flags|share|store|try|host)\/|^\/[\w.-]+\.\w+$/
/** The menu of languages leads out of one on purpose. */
const MENU = /<details class="menu languages">[\s\S]*?<\/details>/g
const others = site.languages.filter((language) => language !== 'en')
const languageOf = (path) => others.find((each) => path.startsWith(`/${each}/`)) ?? 'en'

function pagesIn(folder) {
  const all = readdirSync(join(OUTPUT, folder), { recursive: true }).map(String)
  return all.filter((file) => file.endsWith('.html')).map((file) => `/${file.replaceAll(sep, '/')}`)
}

function* problemsOf(page) {
  const text = readFileSync(join(OUTPUT, page), 'utf8').replace(MENU, '')
  for (const [, address] of text.matchAll(/\shref="(\/[^"#?]*)/g)) {
    const file = address.endsWith('/') ? `${address}index.html` : address
    if (!existsSync(join(OUTPUT, file))) yield `${page} leads to ${address}, which is not there`
    const isAbroad = !SHARED.test(address) && languageOf(address) !== languageOf(page)
    if (isAbroad) yield `${page} leads into another language: ${address}`
  }
}

export function checkLinks() {
  // The reference has no menu: its links to the other languages are made by hand.
  const pages = pagesIn('.').filter(
    (page) => !/^\/(try|store|dashboard|remote)\/|documentation\/interface/.test(page),
  )
  const problems = pages.flatMap((page) => [...problemsOf(page)])
  if (problems.length > 0) throw new Error(problems.join('\n'))
}
