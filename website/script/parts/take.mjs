/** How much of the way that is left is made with each picture: the wheel jumps, the line glides. */
const CATCHING_UP = 0.11
const CLOSE_ENOUGH = 0.0004

/**
 * The line of the first page: it goes round every section on another side, bends without being
 * lifted, and is drawn as far as the visitor has read.
 */
export function drawTake(take) {
  const path = take.querySelector('path')
  const home = take.parentElement
  const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
  let [drawn, wanted, isMoving] = [0, 0, false]

  function measure() {
    const width = document.documentElement.clientWidth
    const inset = Math.max(8, (width - 1240) / 4)
    const [left, right] = [inset, width - inset]
    const start = home.offsetTop
    const sections = [...home.querySelectorAll(':scope > section')]
    const bend = Math.min(48, inset * 1.4 + 14)
    let isRight = true
    // It comes from above the page.
    let line = `M${right} ${-start - 20}`
    for (const section of sections.slice(0, -1)) {
      const height = section.offsetTop + section.offsetHeight + 70
      const [from, to] = isRight ? [right, left] : [left, right]
      const turn = isRight ? -bend : bend
      line += `V${height - bend}Q${from} ${height} ${from + turn} ${height}`
      line += `H${to - turn}Q${to} ${height} ${to} ${height + bend}`
      isRight = !isRight
    }
    // The last section has the colour of the line, which ends by running into it.
    const last = sections.at(-1)
    const edge = home.offsetLeft + last.offsetLeft
    const [side, inward] = isRight ? [right, edge + last.offsetWidth - 60] : [left, edge + 60]
    const middle = last.offsetTop + last.offsetHeight / 2
    const turn = isRight ? -bend : bend
    line += `V${middle - bend}Q${side} ${middle} ${side + turn} ${middle}H${inward}`
    path.setAttribute('d', line)
    follow()
  }

  function step() {
    drawn += (wanted - drawn) * (isStill ? 1 : CATCHING_UP)
    path.style.setProperty('--drawn', drawn.toFixed(4))
    isMoving = Math.abs(wanted - drawn) > CLOSE_ENOUGH
    if (isMoving) requestAnimationFrame(step)
  }

  function follow() {
    const { top, height } = home.getBoundingClientRect()
    wanted = Math.min(1, Math.max(0.02, (innerHeight * 0.72 - top) / height))
    if (isMoving) return
    isMoving = true
    requestAnimationFrame(step)
  }

  addEventListener('scroll', follow, { passive: true })
  new ResizeObserver(measure).observe(home)
}
