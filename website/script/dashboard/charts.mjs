/** Draws a line or columns for days, and rows with bars, in the colours of the website. */
const DRAWN = 'http://www.w3.org/2000/svg'
const HEIGHT = 230
const EDGE = { top: 16, right: 12, bottom: 28, left: 44 }
const LINES = 4
const LABEL_WIDTH = 74
const GAP = 2
const WIDEST = 42

function draw(kind, marks, ...children) {
  const made = document.createElementNS(DRAWN, kind)
  for (const [name, value] of Object.entries(marks)) made.setAttribute(name, value)
  made.append(...children)
  return made
}

function drawWay(kind, way, marks = {}) {
  const made = draw('path', { class: kind, ...marks })
  made.setAttribute('d', way)
  return made
}

/** 1, 2 or 5 and noughts, so that the lines lie at numbers that are easy to read. */
function stepOf(highest) {
  const rough = Math.max(highest, LINES) / LINES
  const size = 10 ** Math.floor(Math.log10(rough))
  return size * [1, 2, 5, 10].find((each) => each * size >= rough)
}

/** A column with a round head and a flat foot. */
function column(x, width, top, foot) {
  const round = Math.min(4, width / 2, foot - top)
  return `M${x} ${foot}V${top + round}q0 ${-round} ${round} ${-round}h${width - 2 * round}
    q${round} 0 ${round} ${round}V${foot}z`
}

function drawDays(place, rows, { isLine, label, format }) {
  const width = place.clientWidth
  const most = Math.max(...rows.map(([, count]) => count), 1)
  const step = stepOf(most)
  const lines = Math.ceil(most / step)
  const highest = step * lines
  const inner = width - EDGE.left - EDGE.right
  const foot = HEIGHT - EDGE.bottom
  const share = inner / rows.length
  const xOf = (at) => EDGE.left + share * (at + 0.5)
  const yOf = (count) => foot - ((foot - EDGE.top) * count) / highest
  const svg = draw('svg', { viewBox: `0 0 ${width} ${HEIGHT}`, role: 'img', 'aria-label': label })

  for (let line = 0; line <= lines; line += 1) {
    const y = yOf(line * step)
    svg.append(draw('line', { class: 'grid', x1: EDGE.left, x2: width - EDGE.right, y1: y, y2: y }))
    const count = draw('text', { class: 'tick', x: EDGE.left - 8, y: y + 4, 'text-anchor': 'end' })
    count.textContent = (line * step).toLocaleString()
    svg.append(count)
  }
  const every = Math.ceil((rows.length * LABEL_WIDTH) / inner)
  rows.forEach(([day], at) => {
    if ((rows.length - 1 - at) % every !== 0) return
    const text = draw('text', { class: 'tick', x: xOf(at), y: HEIGHT - 6, 'text-anchor': 'middle' })
    text.textContent = format(day)
    svg.append(text)
  })
  if (isLine) {
    const way = rows.map(([, count], at) => `${at ? 'L' : 'M'}${xOf(at)} ${yOf(count)}`).join('')
    const area = `${way}L${xOf(rows.length - 1)} ${foot}L${xOf(0)} ${foot}z`
    svg.append(drawWay('area', area))
    svg.append(drawWay('line', way, { pathLength: 1 }))
  } else {
    const thick = Math.min(Math.max(share - GAP, 1), WIDEST)
    rows.forEach(([, count], at) => {
      if (count === 0) return
      const shape = column(xOf(at) - thick / 2, thick, yOf(count), foot)
      svg.append(drawWay('column', shape))
    })
  }
  const cross = draw('line', { class: 'cross', y1: EDGE.top, y2: foot })
  const dot = draw('circle', { class: 'dot' })
  svg.append(cross, ...(isLine ? [dot] : []))
  const point = (at) => {
    svg.toggleAttribute('data-pointed', at !== null)
    if (at === null) return null
    const [x, y] = [xOf(at), yOf(rows[at][1])]
    for (const end of ['x1', 'x2']) cross.setAttribute(end, x)
    dot.setAttribute('cx', x)
    dot.setAttribute('cy', y)
    return { x, y }
  }
  const atOf = (x) => Math.min(Math.max(Math.floor((x - EDGE.left) / share), 0), rows.length - 1)
  return { svg, point, atOf }
}

/** `tell` gives the words of the note beside the day that is pointed at. */
export function showDays(place, rows, wishes) {
  const note = document.createElement('output')
  note.className = 'chart-note'
  let chart = null
  const redraw = () => {
    chart = drawDays(place, rows, wishes)
    place.replaceChildren(chart.svg, note)
  }
  const point = (at) => {
    const spot = chart.point(at)
    note.hidden = !spot
    if (!spot) return
    note.replaceChildren(...wishes.tell(rows[at]))
    const half = note.offsetWidth / 2
    const x = Math.min(Math.max(spot.x, half), place.clientWidth - half)
    note.style.translate = `${x - half}px ${Math.max(spot.y - note.offsetHeight - 14, 0)}px`
  }
  place.onpointermove = ({ clientX }) =>
    point(chart.atOf(clientX - place.getBoundingClientRect().left))
  place.onpointerleave = () => point(null)
  let width = 0
  place.watched?.disconnect()
  place.watched = new ResizeObserver(() => {
    if (width === place.clientWidth) return
    width = place.clientWidth
    redraw()
    point(null)
  })
  place.watched.observe(place)
}

/** Rows of [words, count, name], where `name` is given to `press` if the rows can be pressed. */
export function showBars(place, rows, { none, press, pressed, sign }) {
  const highest = Math.max(...rows.map(([, count]) => count))
  const sum = rows.reduce((all, [, count]) => all + count, 0)
  const made = rows.map(([words, count, name], at) => {
    const row = document.createElement(press ? 'button' : 'div')
    row.className = 'bar'
    row.style.setProperty('--share', count / highest)
    row.style.setProperty('--place', at)
    const title = document.createElement('span')
    if (sign) title.append(sign(name))
    title.append(words)
    const number = document.createElement('strong')
    number.textContent = count.toLocaleString()
    const share = document.createElement('small')
    share.textContent = `${Math.round((count / sum) * 100)}%`
    row.append(title, number, share)
    if (press) {
      row.type = 'button'
      row.ariaPressed = String(pressed === name)
      row.onclick = () => press(name)
    }
    return row
  })
  if (rows.length === 0) {
    const empty = document.createElement('p')
    empty.textContent = none
    made.push(empty)
  }
  place.replaceChildren(...made)
}
