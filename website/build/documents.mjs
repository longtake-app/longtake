/** The documents of the project as pages, in every language of the website. */
import { posix } from 'node:path'

import { marked } from 'marked'

import { read, site, write } from './files.mjs'
import { frame, homeOf, valuesOf, wordsOf } from './pages.mjs'
import { fill } from './template.mjs'

const SOURCE = 'en'
const CODE = /^```.*?^```$/gms

/** `docs/EXTENSIONS.md` is `docs/th/EXTENSIONS.md` in Thai. */
const fileIn = (language, file) =>
  language === SOURCE ? file : posix.join(posix.dirname(file), language, posix.basename(file))

/** The parts of a document in their order: a change in one language is a change in all. */
function shapeOf(text) {
  const words = text.replace(CODE, '```')
  return words.match(/^(#+ |```|\| [`*]|- |\*\*\d+\.)/gm).map((sign) => sign.trim())
}

function readDocument(language, file) {
  const text = read(fileIn(language, file))
  if (shapeOf(text).join() !== shapeOf(read(file)).join()) {
    throw new Error(`${fileIn(language, file)} has other parts than ${file}`)
  }
  return text
}

/** `docs/EXTENSIONS.md` is `/documentation/extensions/` here, and other files are only named. */
function withOurAddresses(text, language) {
  const addresses = Object.entries(site.documents).map(([name, file]) => [
    posix.basename(file),
    `${homeOf(language)}documentation/${name}/`,
  ])
  const known = Object.fromEntries(addresses)
  return text.replace(
    /<a href="(?!https?:|mailto:|#)([^"]+)">(.*?)<\/a>/g,
    (_whole, file, name) => {
      const address = known[posix.basename(file)]
      return address ? `<a href="${address}">${name}</a>` : name
    },
  )
}

export function buildDocument(language, [name, file]) {
  const text = withOurAddresses(marked.parse(readDocument(language, file)), language)
  const [, title] = /<h1>(.*?)<\/h1>/.exec(text)
  const values = valuesOf(language, `documentation/${name}/`, wordsOf(language))
  values.pageTitle = `${title} · Longtake`
  const main = `<main class="page text">${text}</main>`
  write(`${values.path.slice(1)}index.html`, fill(frame, { ...values, main }))
  return values.path
}
