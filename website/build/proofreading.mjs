/** What the page where translations are checked needs to know: languages, words and notes. */
import { allLanguages, read, readData, site } from './files.mjs'
import { flagOf } from './lists.mjs'
import { escape } from './template.mjs'

const NAMES = Object.keys(readData('languages/en.json'))
const ROW = /^\|\s*(`[^|]+`)\s*\|\s*([^|]+?)\s*\|$/gm

/** The guide for translators says what some texts mean, and is the one place that says so. */
function notesOfTexts() {
  const notes = {}
  for (const [, names, note] of read('docs/TRANSLATING.md').matchAll(ROW)) {
    for (const [, wanted] of names.matchAll(/`([^`]+)`/g)) {
      const isIt = wanted.endsWith('.*')
        ? (name) => name.startsWith(wanted.slice(0, -1))
        : (name) => name === wanted
      const found = NAMES.filter(isIt)
      if (found.length === 0) throw new Error(`docs/TRANSLATING.md explains ${wanted}, not a text`)
      for (const name of found) notes[name] = note.replaceAll('`', '')
    }
  }
  return notes
}

const languageLink = (home) => (code) => {
  const name = `<span lang="${code}">${escape(allLanguages[code].name)}</span>`
  const address = `${home}proofread/?language=${code}`
  return `<li><a href="${address}" data-language="${code}">${flagOf(code)}${name}</a></li>`
}

export const textCount = NAMES.length

export function proofreadingValues(home, words) {
  const own = Object.entries(words).filter(([name]) => name.startsWith('proofread.'))
  const spoken = own.map(([name, text]) => [name.replace('proofread.', ''), text])
  const data = { words: Object.fromEntries(spoken), notes: notesOfTexts() }
  const languages = Object.keys(allLanguages).filter((code) => code !== 'en')
  return {
    proofreadLanguages: languages.map(languageLink(home)).join('\n'),
    proofreadData: JSON.stringify(data).replaceAll('<', '\\u003c'),
    humanCheck: site.proofreading.humanCheck,
    humanCheckHere: site.proofreading.humanCheckHere,
    longestText: site.proofreading.longestText,
    longestCredit: site.proofreading.longestCredit,
    textCount,
  }
}
