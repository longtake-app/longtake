/**
 * The line comes in from one side of the window, writes 404 without being lifted, rests, and runs
 * out on the other side. A pointer on it moves through it as through the seek bar of a film.
 */
const LENGTH_SECONDS = 4 * 60 + 4
const DRAWING = 2600
const RESTING = 4200
const LEAVING = 1500
const PAUSE = 350
/** How much of the way to the pointer is made with each picture. */
const CATCHING_UP = 0.16

const take = document.querySelector('.missing-take')
const [path, head, clock] = ['path', 'circle', 'output'].map((name) => take.querySelector(name))
const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
const whole = path.getTotalLength()
/** Most of the line lies outside the window: only the part that is seen has to take time. */
let seen = { from: 0, until: whole }
let wanted = null
let shown = { tail: 0, head: 0 }

const gentle = (share) => (share < 0.5 ? 4 * share ** 3 : 1 - (2 - 2 * share) ** 3 / 2)
const twoDigits = (number) => String(number).padStart(2, '0')
const timeOf = (seconds) => `${Math.floor(seconds / 60)}:${twoDigits(Math.floor(seconds % 60))}`

/** The first and the last place of the line that are within the window. */
function measure() {
  const { left, width } = take.getBoundingClientRect()
  const scale = 1200 / width
  const [first, last] = [-left * scale - 40, (innerWidth - left) * scale + 40]
  const middle = path.getPointAtLength(3000).x
  seen = { from: 3000 + (first - middle), until: whole - (4200 - last) }
}

function show(tail, share) {
  shown = { tail, head: share }
  const reach = seen.until - seen.from
  const [begin, end] = [seen.from + tail * reach, seen.from + share * reach]
  path.style.strokeDasharray = `0 ${begin} ${Math.max(0, end - begin)} ${whole}`
  const { x, y } = path.getPointAtLength(end)
  head.setAttribute('cx', x)
  head.setAttribute('cy', y)
  clock.textContent = `${timeOf(share * LENGTH_SECONDS)} / ${timeOf(LENGTH_SECONDS)}`
}

let began = performance.now()

/** Where the film stands by itself, when nobody holds the line. */
function play(now) {
  const time = (now - began) % (DRAWING + RESTING + LEAVING + PAUSE)
  if (time < DRAWING) return show(0, gentle(time / DRAWING))
  if (time < DRAWING + RESTING) return show(0, 1)
  show(gentle(Math.min(1, (time - DRAWING - RESTING) / LEAVING)), 1)
}

function step(now) {
  if (wanted === null) play(now)
  else show(0, shown.head + (wanted - shown.head) * CATCHING_UP)
  requestAnimationFrame(step)
}

function hold({ clientX }) {
  wanted = Math.min(1, Math.max(0, clientX / innerWidth))
}

/** It goes on from where the pointer left it. */
function letGo() {
  wanted = null
  const drawn = shown.head < 0.5 ? Math.cbrt(shown.head / 4) : 1 - Math.cbrt(2 - 2 * shown.head) / 2
  began = performance.now() - drawn * DRAWING
}

measure()
addEventListener('resize', measure)
if (isStill) show(0, 1)
else {
  take.addEventListener('pointermove', hold)
  take.addEventListener('pointerleave', letGo)
  requestAnimationFrame(step)
}
