/** Says what is wrong with the books of languages. `node development/checkLanguages.mjs fr de` */
import { existsSync, readFileSync } from 'node:fs'

const read = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'))
const english = read('languages/en.json')
const [, , ...wanted] = process.argv
const codes = wanted.length > 0 ? wanted : Object.keys(read('config/languages.json'))
/** Names and measures that are the same everywhere. */
const SAME_EVERYWHERE = /^[\s\d{}()%×:.,+/-]*(?:[A-Z][\w.]*|mpv|yt-dlp|s|bit|https|github|com)?/

const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join()

function problemsOf(code) {
  if (!existsSync(new URL(`../languages/${code}.json`, import.meta.url))) return ['no file']
  const book = read(`languages/${code}.json`)
  const names = Object.keys(english)
  const problems = names.filter((name) => !book[name]?.trim()).map((name) => `missing: ${name}`)
  for (const name of Object.keys(book)) if (!(name in english)) problems.push(`unknown: ${name}`)
  if (Object.keys(book).join() !== names.join()) problems.push('not in the order of en.json')
  for (const name of names.filter((each) => book[each])) {
    const [ours, theirs] = [english[name], book[name]]
    if (placeholders(ours) !== placeholders(theirs)) problems.push(`{} differ: ${name}`)
    if (ours.split('\n').length !== theirs.split('\n').length) problems.push(`lines: ${name}`)
    if (/[\u2013\u2014]/.test(theirs)) problems.push(`long dash: ${name}`)
  }
  const isWord = (name) => english[name].replace(SAME_EVERYWHERE, '').length > 6
  const same = names.filter((name) => code !== 'en' && isWord(name) && book[name] === english[name])
  if (same.length > 25) problems.push(`still English: ${same.slice(0, 12).join(', ')} ...`)
  return problems
}

let count = 0
for (const code of codes) {
  const problems = problemsOf(code)
  count += problems.length
  if (problems.length > 0) console.log(`${code}\n  ${problems.join('\n  ')}`)
}
if (count > 0) process.exitCode = 1
else console.log(`${codes.length} languages are whole`)
