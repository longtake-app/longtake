/**
 * Records every visible thing of a page with every picture that is drawn while something is done,
 * and tells what came, went or changed its place in one step instead of moving there.
 */

/** Runs in the page. `act` is the text of a function, which gets `value`. */
export async function watchInPage(act, value, milliseconds) {
  const LEAF =
    'button, h1, h2, h3, p, span, strong, small, time, img, svg, input, kbd, dt, dd, a, li, label'
  const SEEN = 0.35
  const FAR = 20
  const nameOf = (element) => {
    const words = (
      element.ariaLabel ||
      element.textContent ||
      element.getAttribute('src') ||
      ''
    ).trim()
    const kind = String(element.getAttribute('class') ?? '')
      .replace(/_[a-z0-9]{6}\b/g, '')
      .replace(/^_/, '')
    return `${element.tagName.toLowerCase()}${kind ? `.${kind.split(' ')[0]}` : ''} "${words.slice(0, 28)}"`
  }
  /** Where it is, how much light it has, and which share of it nothing cuts off. */
  const look = (element) => {
    const box = element.getBoundingClientRect()
    if (box.width < 2 || box.height < 2) return null
    let [light, left, top, right, bottom] = [1, box.left, box.top, box.right, box.bottom]
    for (let each = element; each && each !== document.documentElement; each = each.parentElement) {
      const style = getComputedStyle(each)
      if (style.visibility === 'hidden' || style.display === 'none') return null
      light *= Number(style.opacity)
      if (each !== element && style.overflow !== 'visible') {
        const around = each.getBoundingClientRect()
        ;[left, top] = [Math.max(left, around.left), Math.max(top, around.top)]
        ;[right, bottom] = [Math.min(right, around.right), Math.min(bottom, around.bottom)]
      }
    }
    const width = Math.max(0, Math.min(right, innerWidth) - Math.max(left, 0))
    const height = Math.max(0, Math.min(bottom, innerHeight) - Math.max(top, 0))
    const share = (width * height) / (box.width * box.height)
    return { x: box.left, y: box.top, width: box.width, height: box.height, light, share }
  }
  const pictures = []
  const take = () => {
    const now = new Map()
    for (const element of document.querySelectorAll(LEAF)) {
      const seen = look(element)
      if (seen) now.set(element, seen)
    }
    pictures.push({ at: performance.now(), now })
  }
  const start = performance.now()
  take()
  await new Function('value', `return (${act})(value)`)(value)
  while (performance.now() - start < milliseconds) {
    await new Promise(requestAnimationFrame)
    take()
  }
  const seenOf = (one) => (one ? one.light * one.share : 0)
  const wayBetween = (one, other) =>
    one && other ? Math.hypot(other.x - one.x, other.y - one.y) : 0
  const all = [...new Set(pictures.flatMap(({ now }) => [...now.keys()]))]
  const ways = new Map(all.map((each) => [each, pictures.map(({ now }) => now.get(each) ?? null)]))
  const kindOf = (element) => element.tagName + (element.getAttribute('class') ?? '')
  /** Something of the same kind that was, or is, in the same place: the one passes on to the other. */
  const isPassedOn = (element, place, from) => {
    const own = ways.get(element)[place]
    return all.some((other) => {
      if (other === element || kindOf(other) !== kindOf(element)) return false
      const [there, gone] = [ways.get(other)[from], ways.get(other)[place]]
      return there && !gone && wayBetween(there, own) < 8 && Math.abs(there.width - own.width) < 8
    })
  }
  /**
   * How much more of it is seen in one picture than in the one before. While it is there in both only
   * its light counts: what is cut off changes with an edge that moves.
   */
  const changeOf = (one, other) =>
    one && other ? other.light - one.light : seenOf(other) - seenOf(one)
  const found = { came: [], went: [], jumped: [], late: 0, pictures: pictures.length }
  for (let place = 2; place < pictures.length; place += 1) {
    found.late = Math.max(found.late, Math.round(pictures[place].at - pictures[place - 1].at))
  }
  for (const [element, way] of ways) {
    const name = nameOf(element)
    let [step, total] = [0, 0]
    for (let place = 1; place < way.length; place += 1) {
      const [before, after] = [way[place - 1], way[place]]
      const moved = wayBetween(before, after)
      const goesOn = wayBetween(after, way[place + 1])
      const came = changeOf(before, after)
      // What slides past an edge comes into sight while it moves, and that is as it should be.
      const isStill = moved < 2 && goesOn < 2
      if (came > 0.6 && isStill && !isPassedOn(element, place, place - 1)) found.came.push(name)
      if (came < -0.6 && moved < 2 && wayBetween(way[place - 2], before) < 2) {
        const isTaken =
          !after &&
          all.some(
            (other) =>
              other !== element &&
              kindOf(other) === kindOf(element) &&
              !ways.get(other)[place - 1] &&
              ways.get(other)[place] &&
              wayBetween(ways.get(other)[place], before) < 8,
          )
        if (!isTaken) found.went.push(name)
      }
      if (seenOf(before) > SEEN && seenOf(after) > SEEN) {
        step = Math.max(step, moved)
        total += moved
      }
    }
    if (step > FAR && step > 0.6 * total) found.jumped.push(`${name} ${Math.round(step)}px`)
  }
  return found
}

export const watch = (browser, act, value = null, milliseconds = 900) =>
  browser.run(watchInPage, String(act), value, milliseconds)
