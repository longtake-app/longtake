/** What others have said about the texts of a language, and what is said here. */
import { createPass, post } from './person.mjs'

const ADDRESS = '/api/translations'
const MINE = 'longtake-answers'

const readMine = (language) => JSON.parse(localStorage.getItem(`${MINE}-${language}`) ?? '{}')

export const countsOfLanguages = async () => (await fetch(ADDRESS)).json()

export async function openAnswers(language, book, personPlace) {
  const pass = createPass(personPlace, ADDRESS)
  const mine = readMine(language)
  // Without them everything can still be read and answered, so this is no reason to stop.
  const all = await fetch(`${ADDRESS}/${language}`)
    .then((answer) => (answer.ok ? answer.json() : {}))
    .catch(() => ({}))

  const add = (name, text, difference) => {
    const list = (all[name] ??= [])
    const same = list.find((each) => each.text === text)
    if (same) same.count += difference
    else if (difference > 0) list.push({ name, text, count: difference })
  }
  return {
    mine: (name) => mine[name],
    isAnswered: (name) => Boolean(all[name]?.some(({ count }) => count > 0)),
    agreeing: (name) => all[name]?.find(({ text }) => text === book[name])?.count ?? 0,
    suggestions: (name) =>
      (all[name] ?? []).filter(({ text, count }) => text !== book[name] && count > 0),
    async send(name, text, credit) {
      const wish = { language, name, text, credit: credit || null }
      const sendWith = async () =>
        post(ADDRESS, wish, { Authorization: `Bearer ${await pass.get()}` })
      await sendWith().catch((problem) => {
        if (problem.message !== 'pass') throw problem
        pass.forget()
        return sendWith()
      })
      if (mine[name]) add(name, mine[name], -1)
      add(name, text, 1)
      mine[name] = text
      localStorage.setItem(`${MINE}-${language}`, JSON.stringify(mine))
    },
  }
}
