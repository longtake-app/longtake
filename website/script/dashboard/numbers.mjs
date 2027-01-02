/** Makes sums of the rows that the website gives: one for each day, country and thing counted. */
const PAGE = 'page:'
const DOWNLOADS = ['installer', 'store', 'winget']
const DAY = 86_400_000

export const isVisit = ({ what }) => what.startsWith(PAGE)
export const isDownload = ({ what }) => DOWNLOADS.includes(what)
export const pageOf = ({ what }) => what.slice(PAGE.length)
export const total = (rows) => rows.reduce((sum, { count }) => sum + count, 0)

/** The largest first: [name, count]. */
export function sums(rows, nameOf) {
  const all = new Map()
  for (const row of rows) all.set(nameOf(row), (all.get(nameOf(row)) ?? 0) + row.count)
  return [...all].sort(([, one], [, other]) => other - one)
}

const textOf = (time) => new Date(time).toISOString().slice(0, 10)

/** Days as they are counted, in UTC, from `days` ago until today. */
export function lastDays(days, now = Date.now()) {
  return Array.from({ length: days }, (_none, place) => textOf(now - (days - 1 - place) * DAY))
}

/** A day on which nothing happened is a day too. */
export function byDay(rows, days) {
  const found = new Map(sums(rows, ({ day }) => day))
  return days.map((day) => [day, found.get(day) ?? 0])
}

/** In percent, or null where there was nothing before. */
export const changeOf = (now, before) => (before > 0 ? ((now - before) / before) * 100 : null)

const quoted = (cell) => {
  const text = String(cell)
  // A spreadsheet would take these for a formula.
  const plain = /^[=+\-@]/.test(text) ? `'${text}` : text
  return /[",\n]/.test(plain) ? `"${plain.replaceAll('"', '""')}"` : plain
}
export const toTable = (rows) => rows.map((row) => row.map(quoted).join(',')).join('\r\n')
