/** Says what is wrong with an answer, before it is kept and shown to anybody. */
import languages from '../../config/languages.json' with { type: 'json' }
import english from '../../languages/en.json' with { type: 'json' }
import site from '../site.json' with { type: 'json' }

const { longestText, longestCredit } = site.proofreading
const ADDRESS = /https?:|www\.|\w\.(com|net|org|ru|cn|io|xyz|top|shop)\b/i
// eslint-disable-next-line no-control-regex
const UNSEEN = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2060-\u2069\ufeff]/
const LETTER = /[\p{L}\p{N}]/u

const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join()
const linesOf = (text) => text.split('\n').length

export const isLanguage = (language) => language !== 'en' && Object.hasOwn(languages, language)

export function problemOf({ language, name, text, credit }) {
  if (!isLanguage(language)) return 'language'
  if (typeof name !== 'string' || !Object.hasOwn(english, name)) return 'name'
  if (typeof text !== 'string' || text !== text.trim() || !LETTER.test(text)) return 'text'
  if (text.length > longestText || UNSEEN.test(text)) return 'text'
  const original = english[name]
  if (placeholders(original) !== placeholders(text)) return 'placeholders'
  if (linesOf(original) !== linesOf(text)) return 'lines'
  if (ADDRESS.test(text) && !ADDRESS.test(original)) return 'address'
  if (credit === undefined || credit === null) return null
  const isName = typeof credit === 'string' && credit.length <= longestCredit
  return !isName || UNSEEN.test(credit) || ADDRESS.test(credit) ? 'credit' : null
}
