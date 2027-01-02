/** Counts pages that are opened and what is pressed, by day and country, and nobody's name. */
import site from '../site.json' with { type: 'json' }

const COUNTED = new Set([
  ...site.counted,
  ...site.pages.map((page) => `page:${page}`),
  'page:missing',
])
const UNKNOWN = '??'
const ADD = `INSERT INTO presses (day, what, country, count) VALUES (?1, ?2, ?3, 1)
  ON CONFLICT (day, what, country) DO UPDATE SET count = count + 1`

export async function countPress(request, { ANSWERS: numbers, PRESSES_LIMIT: limit }) {
  const isOurs = request.headers.get('Origin') === new URL(request.url).origin
  if (request.method !== 'POST' || !isOurs) return new Response(null, { status: 403 })
  const what = (await request.text()).slice(0, 40)
  if (!COUNTED.has(what)) return new Response(null, { status: 400 })
  // The address is only counted for a minute, and neither written down nor passed on.
  const { success } = await limit.limit({ key: request.headers.get('CF-Connecting-IP') ?? '' })
  if (!success) return new Response(null, { status: 429 })
  const day = new Date().toISOString().slice(0, 10)
  await numbers
    .prepare(ADD)
    .bind(day, what, request.cf?.country ?? UNKNOWN)
    .run()
  return new Response(null, { status: 204 })
}
