/** The numbers of the website, for the maintainer alone. */
import { isOwner } from './owner.mjs'

const MOST_DAYS = 800
const PRESSES = 'SELECT day, what, country, count FROM presses WHERE day >= ?1 ORDER BY day'
const ANSWERS = `SELECT language, COUNT(*) AS answers, COUNT(DISTINCT name) AS texts,
  MAX(answered_at) AS latest FROM answers GROUP BY language ORDER BY answers DESC`

const say = (content, status = 200) =>
  Response.json(content, { status, headers: { 'Cache-Control': 'no-store' } })

export async function tellNumbers(request, environment) {
  if (!(await isOwner(request, environment))) return say({ problem: 'owner' }, 403)
  const wanted = Number(new URL(request.url).searchParams.get('days'))
  const days = Math.min(Math.max(Math.trunc(wanted) || 1, 1), MOST_DAYS)
  const first = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10)
  const { ANSWERS: database } = environment
  const [presses, answers] = await database.batch([
    database.prepare(PRESSES).bind(first),
    database.prepare(ANSWERS),
  ])
  return say({ first, presses: presses.results, translations: answers.results })
}
