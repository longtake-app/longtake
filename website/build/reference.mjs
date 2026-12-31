/** Everything a panel can call, made from `extension-host/longtake.d.ts` in every language. */
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { allLanguages, OUTPUT, PROJECT, read, readData, site } from './files.mjs'
import { homeOf, wordsOf } from './pages.mjs'

const TYPES = 'extension-host/longtake.d.ts'
const WORKING = join(PROJECT, 'website/.reference')
const TYPEDOC = join(PROJECT, 'node_modules/typedoc/bin/typedoc')
const PATH = 'documentation/interface/'
const MARK = '@packageDocumentation'

/** What a comment says, without its stars and line ends. */
const wordsIn = (comment) =>
  comment
    .slice(3, -2)
    .replace(/^\s*\* ?/gm, ' ')
    .replace(MARK, '')
    .replace(/\s+/g, ' ')
    .trim()

function translated(language, book) {
  const left = new Set(Object.keys(book))
  const text = read(TYPES).replace(/\/\*\*[\s\S]*?\*\//g, (comment) => {
    const words = wordsIn(comment)
    if (!(words in book)) throw new Error(`the reference in "${language}" lacks: ${words}`)
    left.delete(words)
    const mark = comment.includes(MARK) ? `\n *\n * ${MARK}\n` : ' '
    return `/** ${book[words]}${mark}*/`
  })
  if (left.size > 0) throw new Error(`the reference in "${language}" has too much: ${[...left]}`)
  return text
}

/** Each language reads its own copy of the types, with the comments in its words. */
function prepare(language) {
  const folder = join(WORKING, language)
  mkdirSync(folder, { recursive: true })
  const isSource = language === 'en'
  const { screen = {}, comments } = isSource
    ? {}
    : readData(`website/words/reference/${language}.json`)
  if (isSource) copyFileSync(join(PROJECT, TYPES), join(folder, 'longtake.d.ts'))
  else writeFileSync(join(folder, 'longtake.d.ts'), translated(language, comments))
  const words = wordsOf(language)
  const others = site.languages.filter((each) => each !== language)
  const options = {
    ...readData('website/typedoc.json'),
    entryPoints: ['longtake.d.ts'],
    tsconfig: 'tsconfig.json',
    out: join(OUTPUT, homeOf(language), PATH),
    name: words['documentation.interface'],
    customCss: join(PROJECT, 'website/style/interface.css'),
    navigationLinks: {
      Longtake: homeOf(language),
      [words['documentation.extensions']]: `${homeOf(language)}documentation/extensions/`,
      ...Object.fromEntries(
        others.map((each) => [allLanguages[each].name, `${homeOf(each)}${PATH}`]),
      ),
    },
    ...(isSource ? {} : { lang: language, locales: { [language]: screen } }),
  }
  const types = { ...readData('website/tsconfig.json'), include: ['longtake.d.ts'] }
  writeFileSync(join(folder, 'typedoc.json'), JSON.stringify(options, null, 2))
  writeFileSync(join(folder, 'tsconfig.json'), JSON.stringify(types, null, 2))
  return join(folder, 'typedoc.json')
}

export function buildReference(language) {
  const options = ['--options', prepare(language)]
  const streams = { stdio: ['ignore', 'ignore', 'inherit'] }
  execFileSync(process.execPath, [TYPEDOC, ...options], { cwd: PROJECT, ...streams })
}
