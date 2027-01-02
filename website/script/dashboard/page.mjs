/** The numbers of the website for the maintainer: what was opened and pressed, when and where. */
import { showBars, showDays } from './charts.mjs'
import * as numbers from './numbers.mjs'

const LANGUAGE = 'th'
const MOST_ROWS = 12
const UNCOUNTED = 'longtake-uncounted'
const page = document.querySelector('.dashboard')
const data = JSON.parse(document.getElementById('dashboard-data').textContent)
const find = (selector) => page.querySelector(selector)
const board = (name) => find(`[data-board="${name}"]`)
const say = (name, values = {}) =>
  data.words[name].replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole)
const countryNames = new Intl.DisplayNames(LANGUAGE, { type: 'region' })
const shortDay = new Intl.DateTimeFormat(LANGUAGE, { day: 'numeric', month: 'short' })
const longDay = new Intl.DateTimeFormat(LANGUAGE, { dateStyle: 'full' })

const state = { days: 30, country: null, rows: [], translations: [], versions: [] }

const isCountry = (code) => /^[A-Z]{2}$/.test(code) && code !== 'XX'
const countryOf = (code) => (isCountry(code) ? countryNames.of(code) : say('unknown'))
function flagOf(code) {
  const flag = document.createElement('img')
  const isThere = isCountry(code)
  Object.assign(flag, { alt: '', width: 24, height: 16, hidden: !isThere })
  flag.onerror = () => (flag.hidden = true)
  if (isThere) flag.setAttribute('src', `/flags/${code}.svg`)
  return flag
}

function words(kind, text) {
  const made = document.createElement(kind)
  made.textContent = text
  return made
}

function tile(title, number, hint, direction = '') {
  const made = document.createElement('div')
  const note = words('small', hint)
  note.dataset.direction = direction
  made.append(words('span', title), words('strong', number), note)
  return made
}

function compared(now, before) {
  const change = numbers.changeOf(now, before)
  if (change === null) return [say('beforeNone')]
  const sign = change > 0 ? '▲' : change < 0 ? '▼' : ''
  const text = `${sign} ${Math.abs(Math.round(change))}%`
  return [say('before', { change: text, days: state.days }), change < 0 ? 'down' : 'up']
}

function showTiles(now, before) {
  const [visits, earlier] = [now, before].map((rows) => numbers.total(rows.filter(numbers.isVisit)))
  const [downloads, earlierDownloads] = [now, before].map((rows) =>
    numbers.total(rows.filter(numbers.isDownload)),
  )
  const [country] = numbers.sums(now.filter(numbers.isVisit), (row) => row.country)
  const rate = visits > 0 ? ((downloads / visits) * 100).toFixed(1) : '0'
  const installers = state.versions.reduce((sum, [, count]) => sum + count, 0)
  const share = country ? Math.round((country[1] / visits) * 100) : 0
  board('tiles').replaceChildren(
    tile(say('visits'), visits.toLocaleString(), ...compared(visits, earlier)),
    tile(say('downloads'), downloads.toLocaleString(), ...compared(downloads, earlierDownloads)),
    tile(say('rate'), rate, ''),
    tile(say('topCountry'), country ? countryOf(country[0]) : '-', say('share', { share })),
    tile(say('installers'), installers.toLocaleString(), say('installersHint')),
  )
}

function showChart(name, rows, days, isLine) {
  const label = say(`${name}ByDay`)
  showDays(board(name), numbers.byDay(rows, days), {
    isLine,
    label,
    format: (day) => shortDay.format(new Date(day)),
    tell: ([day, count]) => [
      words('strong', say('times', { name: say(name), count: count.toLocaleString() })),
      words('span', longDay.format(new Date(day))),
    ],
  })
}

function bars(name, rows, more = {}) {
  showBars(board(name), rows.slice(0, MOST_ROWS), { none: say('none'), ...more })
}

function show() {
  const all = numbers.lastDays(state.days * 2)
  const [earlier, days] = [all.slice(0, state.days), all.slice(state.days)]
  const ofCountry = state.rows.filter(({ country }) => !state.country || country === state.country)
  const now = ofCountry.filter(({ day }) => day >= days[0])
  const before = ofCountry.filter(({ day }) => day >= earlier[0] && day < days[0])
  const [visits, presses] = [
    now.filter(numbers.isVisit),
    now.filter((row) => !numbers.isVisit(row)),
  ]
  const everywhere = state.rows.filter((row) => row.day >= days[0] && numbers.isVisit(row))

  showTiles(now, before)
  showChart('visits', visits, days, true)
  showChart('downloads', now.filter(numbers.isDownload), days, false)
  const countries = numbers.sums(everywhere, ({ country }) => country)
  bars(
    'countries',
    countries.map(([code, count]) => [countryOf(code), count, code]),
    { sign: flagOf, press: choose, pressed: state.country },
  )
  const named =
    (kind) =>
    ([name, count]) => [say(`${kind}.${name}`), count]
  bars('pages', numbers.sums(visits, numbers.pageOf).map(named('page')))
  bars('buttons', numbers.sums(presses, ({ what }) => what).map(named('press')))
  bars('versions', state.versions)
  bars(
    'translations',
    state.translations.map(({ language, answers }) => [data.languages[language], answers]),
  )
  const filter = find('[data-do="all"]')
  filter.hidden = !state.country
  filter.textContent = state.country
    ? `${say('filter', { country: countryOf(state.country) })} × ${say('filterAll')}`
    : ''
}

function choose(country) {
  state.country = state.country === country ? null : country
  show()
}

/** GitHub counts every time an installer was fetched, and answers the browser itself. */
async function readVersions() {
  const place = data.repository.replace('github.com', 'api.github.com/repos')
  const answer = await fetch(`${place}/releases?per_page=100`)
  if (!answer.ok) return []
  return (await answer.json()).flatMap(({ tag_name: version, assets }) =>
    assets
      .filter(({ name }) => name.endsWith('-setup.exe'))
      .map(({ download_count: count }) => [version, count]),
  )
}

async function load() {
  page.toggleAttribute('data-busy', true)
  try {
    const answer = await fetch(`/api/dashboard?days=${state.days * 2}`)
    if (!answer.ok) throw new Error(String(answer.status))
    const { presses, translations } = await answer.json()
    Object.assign(state, { rows: presses, translations })
    find('.dashboard-problem').hidden = true
    show()
  } catch {
    find('.dashboard-problem').hidden = false
  }
  page.toggleAttribute('data-busy', false)
}

function save() {
  const first = numbers.lastDays(state.days)[0]
  const rows = state.rows.filter(({ day }) => day >= first)
  const table = numbers.toTable([
    ['day', 'kind', 'name', 'country', 'count'],
    ...rows.map((row) => {
      const kind = numbers.isVisit(row) ? 'page' : 'press'
      return [row.day, kind, row.what.replace('page:', ''), row.country, row.count]
    }),
    ...state.versions.map(([version, count]) => ['', 'github', version, '', count]),
    ...state.translations.map(({ language, answers }) => ['', 'answers', language, '', answers]),
  ])
  const link = document.createElement('a')
  // The mark at the beginning tells Excel that the letters are Unicode.
  link.href = URL.createObjectURL(new Blob([`\ufeff${table}`], { type: 'text/csv' }))
  link.download = `longtake-${first}-${numbers.lastDays(1)[0]}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

const uncounted = find('[data-do="uncounted"]')
if (localStorage.getItem(UNCOUNTED) === null) localStorage.setItem(UNCOUNTED, '1')
uncounted.checked = localStorage.getItem(UNCOUNTED) === '1'
uncounted.addEventListener('change', () =>
  localStorage.setItem(UNCOUNTED, uncounted.checked ? '1' : ''),
)
page.addEventListener('click', ({ target }) => {
  const { do: wish, days } = target.closest('button')?.dataset ?? {}
  if (wish === 'export') save()
  if (wish === 'print') globalThis.print()
  if (wish === 'again') location.reload()
  if (wish === 'all') choose(state.country)
  if (!days) return
  state.days = Number(days)
  for (const each of page.querySelectorAll('[data-days]')) {
    each.ariaPressed = String(each.dataset.days === days)
  }
  void load()
})

await load()
state.versions = await readVersions().catch(() => [])
if (find('.dashboard-problem').hidden) show()
