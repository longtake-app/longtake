/** Keeps what people say about the translations, and tells how many say the same. */
import site from '../site.json' with { type: 'json' }
import { isLanguage, problemOf } from './checkAnswer.mjs'
import { isPerson, isVoter, makePass, voterOf } from './pass.mjs'

const { mostSuggestions, passMinutes } = site.proofreading
const PLACE = '/api/translations'
const LONGEST_BODY = 4000

const COUNTS = 'SELECT language, COUNT(DISTINCT name) AS count FROM answers GROUP BY language'
const SAME = `SELECT name, text, agree AS count FROM suggested
  WHERE language = ?1 ORDER BY name, count DESC`
const OTHERS = `SELECT COUNT(DISTINCT text) AS count, MAX(text = ?3) AS isKnown FROM answers
  WHERE language = ?1 AND name = ?2`
const KEEP = `INSERT INTO answers (language, name, voter, text, credit, answered_at)
  VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT (language, name, voter)
  DO UPDATE SET text = ?4, credit = ?5, answered_at = ?6`

const say = (content, status = 200) =>
  Response.json(content, { status, headers: { 'Cache-Control': 'no-store' } })
const refuse = (problem, status) => say({ problem }, status)

async function bodyOf(request) {
  const text = await request.text()
  if (text.length > LONGEST_BODY) return null
  try {
    const body = JSON.parse(text)
    return typeof body === 'object' ? body : null
  } catch {
    return null
  }
}

async function start(request, { STARTS_LIMIT: limit, TURNSTILE_SECRET: secret }) {
  // The address is only counted for a minute, and neither written down nor passed on.
  const { success } = await limit.limit({ key: request.headers.get('CF-Connecting-IP') ?? '' })
  if (!success) return refuse('often', 429)
  const { token, voter } = (await bodyOf(request)) ?? {}
  if (!isVoter(voter) || typeof token !== 'string') return refuse('form', 400)
  if (!(await isPerson(token, secret))) return refuse('person', 403)
  return say({ pass: await makePass(voter, passMinutes, secret), minutes: passMinutes })
}

async function keep(request, { ANSWERS: answers, ANSWERS_LIMIT: limit, TURNSTILE_SECRET: secret }) {
  const pass = request.headers.get('Authorization')?.replace('Bearer ', '')
  const voter = await voterOf(pass, secret)
  if (!voter) return refuse('pass', 401)
  if (!(await limit.limit({ key: voter })).success) return refuse('often', 429)
  const answer = await bodyOf(request)
  const problem = answer ? problemOf(answer) : 'form'
  if (problem) return refuse(problem, 400)
  const { language, name, text, credit } = answer
  const others = await answers.prepare(OTHERS).bind(language, name, text).first()
  if (!others.isKnown && others.count >= mostSuggestions) return refuse('full', 409)
  const values = [language, name, voter, text, credit?.trim() || null, Date.now()]
  await answers
    .prepare(KEEP)
    .bind(...values)
    .run()
  return say({ isKept: true })
}

async function tellCounts({ ANSWERS: answers }) {
  const { results } = await answers.prepare(COUNTS).all()
  return say(Object.fromEntries(results.map(({ language, count }) => [language, count])))
}

async function tellLanguage(language, { ANSWERS: answers }) {
  if (!isLanguage(language)) return refuse('language', 404)
  const { results } = await answers.prepare(SAME).bind(language).all()
  return say(Object.groupBy(results, ({ name }) => name))
}

export function answerTranslations(request, environment) {
  const { pathname, origin } = new URL(request.url)
  const [root, place = ''] = [pathname.slice(0, PLACE.length), pathname.slice(PLACE.length + 1)]
  if (root !== PLACE) return refuse('place', 404)
  if (request.method === 'GET') {
    return place === '' ? tellCounts(environment) : tellLanguage(place, environment)
  }
  if (request.method !== 'POST') return refuse('method', 405)
  if (request.headers.get('Origin') !== origin) return refuse('origin', 403)
  if (place === 'start') return start(request, environment)
  return place === '' ? keep(request, environment) : refuse('place', 404)
}
